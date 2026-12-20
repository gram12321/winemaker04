import React, { useState, useEffect } from 'react';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui';
import { ChevronLeft, Minimize2, Maximize2, ChevronUp, ChevronDown } from 'lucide-react';
import { ActivityCard } from '@/lib/features/activities/ui/ActivityCard';
import { Activity } from '@/lib/types/types';
import { activitiesFeature } from '@/lib/features/activities';
import { useGameStateWithData } from '@/hooks/useGameState';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { createStorageAllocationPlan, getAvailableStorageVessels } from '@/lib/services/wine/winery/storageVesselAllocationService';
import { v4 as uuidv4 } from 'uuid';
import type { StorageVessel } from '@/lib/types/storageVessels';

type PanelState = 'hidden' | 'minimized' | 'full';
type MobileState = 'closed' | 'open';

/**
 * ActivityPanel - Centralized sidebar for managing game activities
 * Features:
 * - Drag & drop reordering with @dnd-kit
 * - Individual card minimize/expand
 * - Real-time progress tracking
 * - Three panel states: hidden, minimized, full
 */
export const ActivityPanel: React.FC = () => {
  // Panel state management
  const [panelState, setPanelState] = useState<PanelState>('full');
  const [mobileState, setMobileState] = useState<MobileState>('closed');
  const [minimizedCards, setMinimizedCards] = useState<Set<string>>(new Set());
  const [orderedActivityIds, setOrderedActivityIds] = useState<string[]>([]);
  const [activityProgresses, setActivityProgresses] = useState<Record<string, { progress: number; timeRemaining: string }>>({});
  const [capacityActivity, setCapacityActivity] = useState<Activity | null>(null);
  const [availableVessels, setAvailableVessels] = useState<StorageVessel[]>([]);
  const [selectedVesselId, setSelectedVesselId] = useState<string | null>(null);
  const [addingCapacity, setAddingCapacity] = useState(false);
  const [capacityError, setCapacityError] = useState<string | null>(null);
  const [orderAnnouncement, setOrderAnnouncement] = useState('');

  useEffect(() => {
    if (!capacityActivity) return;
    void getAvailableStorageVessels().then(setAvailableVessels).catch(() => setAvailableVessels([]));
    setSelectedVesselId(null);
    setCapacityError(null);
  }, [capacityActivity]);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktopQuery.matches) setMobileState('closed');
    };
    closeOnDesktop();
    desktopQuery.addEventListener('change', closeOnDesktop);
    return () => desktopQuery.removeEventListener('change', closeOnDesktop);
  }, []);

  // Drag & drop configuration
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Load activities from database via game state hook
  const activities = useGameStateWithData(activitiesFeature.reads.getAll, []);

  useEffect(() => {
    // Initialize or update ordered IDs
    const currentIds = activities.map(a => a.id);
    setOrderedActivityIds(prev => {
      // Keep existing order for activities that still exist
      const existingOrder = prev.filter(id => currentIds.includes(id));
      // Add new activities to the end
      const newIds = currentIds.filter(id => !prev.includes(id));
      return [...existingOrder, ...newIds];
    });
  }, [activities]);

  // Load progress for all activities
  useEffect(() => {
    const loadProgresses = async () => {
      const progresses: Record<string, any> = {};
      await Promise.all(activities.map(async (activity) => {
        const progress = await activitiesFeature.reads.getProgress(activity.id);
        if (progress) {
          progresses[activity.id] = progress;
        }
      }));
      setActivityProgresses(progresses);
    };

    if (activities.length > 0) {
      loadProgresses();
    }
  }, [activities]);

  // Event handlers
  const handleCancelActivity = async (activityId: string) => {
    try {
      await activitiesFeature.lifecycle.cancel(activityId);
      // useGameStateWithData hook automatically refreshes activities
    } catch (error) {
      console.error('Error in handleCancelActivity:', error);
    }
  };

  const handlePauseActivity = async (activityId: string) => {
    try {
      await activitiesFeature.lifecycle.pause(activityId);
    } catch (error) {
      console.error('Error in handlePauseActivity:', error);
    }
  };

  const handleResumeActivity = async (activityId: string) => {
    try {
      const activity = activities.find((candidate) => candidate.id === activityId);
      if (activity?.params.storageCapacityBlocked && activity.params.storagePlanId) {
        setCapacityActivity(activity);
        return;
      }
      await activitiesFeature.lifecycle.resume(activityId);
    } catch (error) {
      console.error('Error in handleResumeActivity:', error);
    }
  };

  const handleAddCapacity = async () => {
    if (!capacityActivity || !selectedVesselId) return;
    setAddingCapacity(true);
    setCapacityError(null);
    try {
      const vessel = availableVessels.find((candidate) => candidate.id === selectedVesselId);
      if (!vessel) return;
      const result = await createStorageAllocationPlan({ requiredLitres: vessel.capacityLitres, vesselId: vessel.id, activityId: capacityActivity.id });
      if (!result.planId) {
        setCapacityError(result.error ?? 'Could not reserve the selected Storage Vessel.');
        return;
      }
      const updated = await activitiesFeature.lifecycle.update(capacityActivity.id, {
        params: { ...capacityActivity.params, storagePlanId: result.planId, outputBatchId: uuidv4(), storageCapacityBlocked: false },
      });
      const resumed = updated && await activitiesFeature.lifecycle.resume(capacityActivity.id);
      if (!resumed) {
        setCapacityError('A new batch vessel was reserved, but the activity could not be resumed.');
        return;
      }
      setCapacityActivity(null);
    } catch (error) {
      console.error('Error adding Storage Vessel capacity:', error);
      setCapacityError('Could not update this activity. Please try again.');
    } finally {
      setAddingCapacity(false);
    }
  };

  const handleTogglePanel = () => {
    const states: PanelState[] = ['hidden', 'minimized', 'full'];
    const currentIndex = states.indexOf(panelState);
    const nextIndex = (currentIndex + 1) % states.length;
    setPanelState(states[nextIndex]);
  };

  const handleToggleMobile = () => {
    setMobileState(prev => prev === 'open' ? 'closed' : 'open');
  };

  const handleToggleCardMinimize = (activityId: string) => {
    setMinimizedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(activityId)) {
        newSet.delete(activityId);
      } else {
        newSet.add(activityId);
      }
      return newSet;
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setOrderedActivityIds((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const moveActivity = (activityId: string, direction: -1 | 1) => {
    const currentIndex = orderedActivityIds.indexOf(activityId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= orderedActivityIds.length) return;
    setOrderedActivityIds((items) => arrayMove(items, currentIndex, nextIndex));
    setOrderAnnouncement(`Activity moved to position ${nextIndex + 1} of ${orderedActivityIds.length}.`);
  };

  // Utility functions
  const getToggleIcon = () => {
    switch (panelState) {
      case 'hidden': return <ChevronLeft className="h-4 w-4" />;
      case 'minimized': return <Maximize2 className="h-4 w-4" />;
      case 'full': return <Minimize2 className="h-4 w-4" />;
    }
  };

  const getToggleTooltip = () => {
    switch (panelState) {
      case 'hidden': return 'Show Activities';
      case 'minimized': return 'Expand Activities';
      case 'full': return 'Minimize Activities';
    }
  };

  const getOrderedActivities = () => {
    const activityMap = new Map(activities.map(a => [a.id, a]));
    return orderedActivityIds
      .map(id => activityMap.get(id))
      .filter(Boolean) as Activity[];
  };

  const activeActivitiesCount = activities.filter(activity => activity.status === 'active').length;
  const pausedActivitiesCount = activities.filter(activity => activity.status === 'paused').length;

  return (
    <>
      <div aria-live="polite" className="sr-only hidden lg:block">{orderAnnouncement}</div>
      {/* Mobile floating button */}
      <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] right-3 z-40 lg:hidden">
        <Button
          variant="outline"
          size="default"
          onClick={handleToggleMobile}
          aria-label={`${mobileState === 'open' ? 'Close' : 'Open'} activities panel, ${activities.length} activities`}
          aria-expanded={mobileState === 'open'}
          className="max-lg:min-h-11 border-gray-600 bg-gray-900 text-white shadow-lg hover:bg-gray-800"
        >
          <span aria-hidden="true">📋</span>
          <span className="sr-only">Activities</span>
          {activities.length}
        </Button>
      </div>

      <Dialog open={mobileState === 'open'} onOpenChange={(open) => setMobileState(open ? 'open' : 'closed')}>
        <DialogContent className="fixed inset-x-0 bottom-0 top-auto m-0 flex h-[min(80dvh,36rem)] max-h-[calc(100dvh-env(safe-area-inset-top))] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-2xl border border-gray-700 bg-gray-900 p-0 text-white shadow-2xl lg:hidden">
          <div aria-live="polite" className="sr-only">{orderAnnouncement}</div>
          <DialogHeader className="border-b border-gray-700 px-4 py-4 pr-14 text-left">
            <DialogTitle className="text-xl font-semibold text-white">Activities</DialogTitle>
            <DialogDescription className="text-gray-300">
              {activeActivitiesCount} active, {pausedActivitiesCount} paused
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] scrollbar-styled">
            {activities.length === 0 ? (
              <div className="text-center text-gray-300 mt-8">
                <p>No active activities</p>
                <p className="text-sm mt-2">Start planting or other activities to see progress here</p>
              </div>
            ) : (
              <div className="space-y-3">
                {getOrderedActivities().map((activity, index) => {
                  const progress = activityProgresses[activity.id];
                  return (
                    <div key={activity.id} className="relative rounded-lg">
                      <ActivityOrderControls index={index} count={activities.length} onMoveUp={() => moveActivity(activity.id, -1)} onMoveDown={() => moveActivity(activity.id, 1)} />
                      <ActivityCard
                        activity={activity}
                        progress={progress?.progress || 0}
                        timeRemaining={progress?.timeRemaining || 'Calculating...'}
                        onCancel={() => handleCancelActivity(activity.id)}
                        onPause={() => handlePauseActivity(activity.id)}
                        onResume={() => handleResumeActivity(activity.id)}
                        isMinimized={minimizedCards.has(activity.id)}
                        onToggleMinimize={() => handleToggleCardMinimize(activity.id)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* Desktop panel */}
      {panelState === 'hidden' ? (
        <div className="fixed right-4 top-1/2 transform -translate-y-1/2 z-50 hidden lg:block">
          <Button
            variant="outline"
            size="sm"
            onClick={handleTogglePanel}
            title={getToggleTooltip()}
            className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700"
          >
            {getToggleIcon()}
          </Button>
        </div>
      ) : (
        <div data-activity-panel={panelState} className={`fixed right-0 top-0 h-screen z-40 transition-all duration-300 hidden lg:block ${
          panelState === 'minimized' ? 'w-8' : 'w-56'
        }`}>
          <div className="flex h-screen flex-col border-l border-gray-700 bg-gray-900 text-sm shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between p-2.5 border-b border-gray-700">
              {panelState === 'full' && (
                <div>
                  <h2 className="text-white font-semibold">Activity Panel</h2>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {activeActivitiesCount} active • {pausedActivitiesCount} paused
                  </p>
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleTogglePanel}
                title={getToggleTooltip()}
                className="text-gray-400 hover:text-white hover:bg-gray-800"
              >
                {getToggleIcon()}
              </Button>
            </div>

            {/* Content */}
            <div className="min-h-0 flex-1 overflow-y-auto p-2 scrollbar-styled">
              {panelState === 'full' ? (
                <>
                  {activities.length === 0 ? (
                    <div className="text-center text-gray-500 mt-8">
                      <p>No active activities</p>
                      <p className="text-sm mt-2">Start planting or other activities to see progress here</p>
                    </div>
                  ) : (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext
                        items={orderedActivityIds}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-3">
                          {getOrderedActivities().map((activity, index) => {
                            const progress = activityProgresses[activity.id];
                            const isMinimized = minimizedCards.has(activity.id);
                            return (
                              <SortableActivityCard
                                key={activity.id}
                                activity={activity}
                                progress={progress?.progress || 0}
                                timeRemaining={progress?.timeRemaining || 'Calculating...'}
                                onCancel={() => handleCancelActivity(activity.id)}
                                onPause={() => handlePauseActivity(activity.id)}
                                onResume={() => handleResumeActivity(activity.id)}
                                isMinimized={isMinimized}
                                onToggleMinimize={() => handleToggleCardMinimize(activity.id)}
                                index={index}
                                count={activities.length}
                                onMoveUp={() => moveActivity(activity.id, -1)}
                                onMoveDown={() => moveActivity(activity.id, 1)}
                              />
                            );
                          })}
                        </div>
                      </SortableContext>
                    </DndContext>
                  )}
                </>
              ) : (
                // Minimized view - just show count
                <div className="flex flex-col items-center justify-center h-full">
                  <div className="bg-gray-800 rounded-lg p-3 mb-3 text-center">
                    <div className="text-white font-bold text-xl">
                      {activities.length}
                    </div>
                    <div className="text-gray-400 text-xs mt-1">
                      Active
                    </div>
                  </div>
                  
                  {/* Mini progress indicators */}
                  <div className="w-full space-y-2">
                    {activities.slice(0, 3).map((activity) => {
                      const progress = activityProgresses[activity.id];
                      return (
                        <div key={activity.id} className="w-full">
                          <div className="w-full bg-gray-700 rounded-full h-1">
                            <div 
                              className="bg-green-500 h-1 rounded-full transition-all duration-300"
                              style={{ width: `${progress?.progress || 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    
                    {activities.length > 3 && (
                      <div className="text-gray-500 text-xs text-center mt-2">
                        +{activities.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <Dialog open={Boolean(capacityActivity)} onOpenChange={(open) => { if (!open && !addingCapacity) setCapacityActivity(null); }}>
        {capacityActivity && (
          <DialogContent className="max-w-md">
            <DialogHeader className="text-left">
              <DialogTitle>Choose Next Harvest Vessel</DialogTitle>
              <DialogDescription>This vessel is full. Choose one new vessel; resumed harvesting creates a separate wine batch.</DialogDescription>
            </DialogHeader>
            <div className="max-h-[35dvh] space-y-2 overflow-y-auto">
              {availableVessels.length === 0 && <p className="text-sm text-red-600">No available Storage Vessels. Buy equipment before resuming.</p>}
              {availableVessels.map((vessel) => <label key={vessel.id} className="flex max-lg:min-h-11 cursor-pointer items-center gap-3 rounded border border-gray-200 p-2 text-sm"><input type="radio" name="next-harvest-vessel" className="size-5" checked={selectedVesselId === vessel.id} onChange={() => setSelectedVesselId(vessel.id)} /><span>{vessel.capacityLitres.toLocaleString()} L {vessel.material} {vessel.vesselType.replace('_', ' ')}</span></label>)}
            </div>
            {capacityError && <p className="mt-3 text-sm text-red-600">{capacityError}</p>}
            <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => setCapacityActivity(null)} disabled={addingCapacity} className="max-lg:min-h-11">Cancel</Button>
              <Button onClick={() => void handleAddCapacity()} disabled={addingCapacity || !selectedVesselId} className="max-lg:min-h-11 bg-amber-600 hover:bg-amber-500">{addingCapacity ? 'Updating...' : 'Start next batch and resume'}</Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
};

// Sortable wrapper component for ActivityCard
interface SortableActivityCardProps {
  activity: Activity;
  progress: number;
  timeRemaining: string;
  onCancel?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  isMinimized?: boolean;
  onToggleMinimize?: () => void;
  index: number;
  count: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

const ActivityOrderControls: React.FC<{ index: number; count: number; onMoveUp: () => void; onMoveDown: () => void }> = ({ index, count, onMoveUp, onMoveDown }) => (
  <div className="absolute left-2 top-1 z-10 flex gap-1 text-gray-200 lg:left-8 lg:gap-0 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 [@media(any-pointer:coarse)]:opacity-100">
    <Button type="button" variant="ghost" size="icon" className="size-11 lg:size-7" aria-label="Move activity earlier" title="Move activity earlier" disabled={index === 0} onClick={onMoveUp}>
      <ChevronUp aria-hidden="true" />
    </Button>
    <Button type="button" variant="ghost" size="icon" className="size-11 lg:size-7" aria-label="Move activity later" title="Move activity later" disabled={index === count - 1} onClick={onMoveDown}>
      <ChevronDown aria-hidden="true" />
    </Button>
  </div>
);

/**
 * SortableActivityCard - Wrapper component that adds drag-and-drop functionality to ActivityCard
 * Uses @dnd-kit/sortable to enable reordering of activity cards
 */
const SortableActivityCard: React.FC<SortableActivityCardProps> = ({
  activity,
  progress,
  timeRemaining,
  onCancel,
  onPause,
  onResume,
  isMinimized,
  onToggleMinimize,
  index,
  count,
  onMoveUp,
  onMoveDown
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: activity.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      className="group relative"
    >
      <ActivityOrderControls index={index} count={count} onMoveUp={onMoveUp} onMoveDown={onMoveDown} />
      <ActivityCard
        activity={activity}
        progress={progress}
        timeRemaining={timeRemaining}
        onCancel={onCancel}
        onPause={onPause}
        onResume={onResume}
        isMinimized={isMinimized}
        onToggleMinimize={onToggleMinimize}
        dragAttributes={attributes}
        dragListeners={listeners}
      />
    </div>
  );
};
