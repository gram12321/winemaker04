import { Dialog, DialogContent, DialogTitle } from '@/components/ui/shadCN/dialog';
// Staff Assignment Modal
// Modal for assigning staff members to activities

import React, { useState, useEffect } from 'react';
import { Activity, Staff } from '@/lib/types/types';
import { calculateActivityStaffWorkPreview, getActivityStaffWorkContext, type ActivityStaffWorkContext } from '../../services/activityWorkPreviewService';
import { getRelevantSkillKey, getRelevantSkillName, getStaffContributionBreakdown } from '../../services/workcalculators/workCalculator';
import { activitiesFeature } from '@/lib/features/activities';
import { notificationService } from '@/lib/services';
import { staffFeature } from '@/lib/features/staff';
import { NotificationCategory } from '@/lib/types/types';
import { formatNumber, getFlagIcon, getSkillColor } from '@/lib/utils';
import { getSkillLevelInfo } from '@/lib/constants/staffConstants';
import { Button } from '@/components/ui';
import { useGameState } from '@/hooks/useGameState';

interface StaffAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  activity: Activity;
}

/**
 * Modal for assigning staff to an activity
 * Shows available staff with skill visualizations and live work calculation
 */
export const StaffAssignmentModal: React.FC<StaffAssignmentModalProps> = ({
  isOpen,
  onClose,
  activity
}) => {
  const gameState = useGameState();
  const allStaff = gameState.staff || [];
  const currentAssignedIds = activity.params.assignedStaffIds || [];
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>(currentAssignedIds);
  const [selectAll, setSelectAll] = useState(false);
  const [workContext, setWorkContext] = useState<ActivityStaffWorkContext | null>(null);

  // Update select all state when selection changes
  useEffect(() => {
    setSelectAll(selectedStaffIds.length === allStaff.length && allStaff.length > 0);
  }, [selectedStaffIds, allStaff.length]);

  useEffect(() => {
    let cancelled = false;
    void getActivityStaffWorkContext(
      activity,
      gameState.activities || [],
      gameState,
      selectedStaffIds,
    ).then(context => {
      if (!cancelled) setWorkContext(context);
    }).catch(error => {
      console.error('Failed to calculate staff assignment preview:', error);
      if (!cancelled) setWorkContext(null);
    });

    return () => {
      cancelled = true;
    };
  }, [activity, gameState, selectedStaffIds]);

  if (!isOpen) return null;

  const handleToggleStaff = (staffId: string) => {
    setSelectedStaffIds(prev =>
      prev.includes(staffId)
        ? prev.filter(id => id !== staffId)
        : [...prev, staffId]
    );
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedStaffIds([]);
    } else {
      setSelectedStaffIds(allStaff.map(s => s.id));
    }
  };

  const handleSave = async () => {
    try {
      // Update activity with new staff assignments
      const success = await activitiesFeature.lifecycle.update(activity.id, {
        params: {
          ...activity.params,
          assignedStaffIds: selectedStaffIds
        }
      });

      if (success) {
        await notificationService.addMessage(`Assigned ${selectedStaffIds.length} staff to ${activity.title}`, 'staffAssignmentModal.handleSave', 'Staff Assignment', NotificationCategory.STAFF_MANAGEMENT);
        onClose();
      } else {
        await notificationService.addMessage('Failed to assign staff', 'staffAssignmentModal.handleSave', 'Staff Assignment Error', NotificationCategory.SYSTEM);
      }
    } catch (error) {
      console.error('Error assigning staff:', error);
      await notificationService.addMessage('Failed to assign staff', 'staffAssignmentModal.handleSave', 'Staff Assignment Error', NotificationCategory.SYSTEM);
    }
  };

  // Calculate work preview
  const selectedStaff = allStaff.filter(s => selectedStaffIds.includes(s.id));
  const staffTaskCounts = workContext?.staffTaskCounts || new Map<string, number>();

  const workPreview = workContext
    ? calculateActivityStaffWorkPreview(activity, selectedStaff, workContext)
    : null;
  const workPerWeek = workPreview?.workPerWeek ?? 0;
  const weeksToComplete = workPreview?.weeksToComplete ?? 0;

  const relevantSkill = getRelevantSkillName(activity.category);
  const relevantSkillKey = getRelevantSkillKey(activity.category);

  // Get the team that auto-assigns to this activity
  const defaultTeam = staffFeature.teams.getForCategory(gameState.teams || [], activity.category);
  const teamMemberCount = defaultTeam?.memberIds.length || 0;

  // Render skill bars for a staff member (reusable list component)
  const renderSkillBars = (staff: Staff) => (
    <div className="w-full sm:w-60">
      {staffFeature.ui.renderSkillBars({ staff, relevantSkill: relevantSkillKey, taskCountMap: staffTaskCounts })}
    </div>
  );

  const renderActivityBonuses = (staff: Staff) => {
    const bonuses = getStaffContributionBreakdown(staff, activity.category, workContext?.grapeVariety);
    if (bonuses.taskBonus === 0 && bonuses.grapeBonus === 0) {
      return <span className="text-xs text-gray-500">No matching bonus</span>;
    }

    return (
      <div className="flex flex-wrap gap-1 text-xs">
        {bonuses.taskBonus > 0 && <span className="bg-blue-700 text-white px-2 py-1 rounded">Task +{formatNumber(bonuses.taskBonus * 100, { decimals: 0 })}%</span>}
        {bonuses.grapeBonus > 0 && <span className="bg-purple-700 text-white px-2 py-1 rounded">{workContext?.grapeVariety} mastery +{formatNumber(bonuses.grapeBonus * 100, { decimals: 1 })}%</span>}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent overlayClassName="lg:bg-black/50" onPointerDownOutside={(event) => event.preventDefault()} aria-describedby={undefined} className="bg-gray-900 rounded-lg shadow-lg w-full max-w-2xl lg:max-w-4xl short-screen-form overflow-hidden flex flex-col scrollbar-styled w-[calc(100%-1rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem)] lg:max-h-[90vh] min-w-0 gap-0 p-0 [&>button]:text-gray-200">
        {/* Header */}
        <div className="flex justify-between items-start shrink-0 gap-3 p-3 pr-16 sm:p-6 sm:pr-16 border-b border-gray-700">
          <div className="flex-1 min-w-0">
            <DialogTitle className="text-lg sm:text-xl font-bold text-white">Assign Staff</DialogTitle>
            <p className="text-xs sm:text-sm text-gray-400 mt-1 break-words">{activity.title}</p>
            {defaultTeam && (
              <div className="mt-2 text-xs text-gray-500 flex items-center gap-1">
                <span>{defaultTeam.icon}</span>
                <span className="italic break-words">
                  Auto-assigns team: {defaultTeam.name} ({teamMemberCount} {teamMemberCount === 1 ? 'member' : 'members'})
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-styled">
        {/* Work Preview */}
        <div className="bg-gray-800 p-3 sm:p-4 border-b border-gray-700">
          <h3 className="text-sm font-semibold text-white mb-3">Work Progress Preview</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 mb-3 text-xs sm:text-sm text-gray-300">
            <div>
              <span className="font-medium">Work per Week:</span><br className="sm:hidden" />
              <span className="sm:ml-1">{formatNumber(workPerWeek, { decimals: 0 })} units</span>
            </div>
            <div>
              <span className="font-medium">Progress:</span><br className="sm:hidden" />
              <span className="sm:ml-1">{formatNumber(activity.completedWork, { decimals: 0 })}/{formatNumber(activity.totalWork, { decimals: 0 })} units</span>
            </div>
            <div>
              <span className="font-medium">Weeks to Complete:</span><br className="sm:hidden" />
              <span className="sm:ml-1">{weeksToComplete > 0 ? weeksToComplete : 'N/A'}</span>
            </div>
          </div>

          {/* Progress bar with completed work + week segments overlay */}
          <div className="h-4 bg-gray-700 rounded-full relative overflow-hidden">
            {/* Completed work - solid fill */}
            <div
              className="h-full bg-green-600 absolute left-0 top-0 transition-all duration-300"
              style={{ width: `${(activity.completedWork / activity.totalWork) * 100}%` }}
            />

            {/* Week segments overlay for remaining work */}
            {weeksToComplete > 0 && weeksToComplete <= 20 && (
              <div className="h-full flex absolute left-0 top-0 w-full">
                {Array.from({ length: weeksToComplete }, (_, index) => {
                  const weekStart = (index * workPerWeek) / activity.totalWork * 100;
                  const weekEnd = ((index + 1) * workPerWeek) / activity.totalWork * 100;
                  const completedPercent = (activity.completedWork / activity.totalWork) * 100;

                  // Only show segments that extend beyond completed work
                  const segmentStart = Math.max(weekStart, completedPercent);
                  const segmentEnd = weekEnd;
                  const segmentWidth = Math.max(0, segmentEnd - segmentStart);

                  if (segmentWidth <= 0) return null; // Don't render if fully completed

                  return (
                    <div
                      key={index}
                      className="h-full transition-all duration-300 bg-gray-500 opacity-60 m-0.5 rounded-sm"
                      title={`Week ${index + 1} (Planned)`}
                      style={{
                        width: `${segmentWidth}%`,
                        marginLeft: `${segmentStart - weekStart}%`
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* Fallback for long activities - just show completed work */}
            {weeksToComplete > 20 && (
              <div
                className="h-full bg-green-600 absolute left-0 top-0 transition-all duration-300"
                style={{ width: `${(activity.completedWork / activity.totalWork) * 100}%` }}
              />
            )}
          </div>

          {weeksToComplete > 20 && (
            <div className="text-xs text-gray-400 text-center mt-1">
              Progress bar shows one segment for each week of estimated work.
            </div>
          )}

          <p className="text-xs text-gray-400 mt-2">
            Primary skill: <span className="font-medium" style={{ color: getSkillColor(relevantSkillKey) }}>{relevantSkill}</span>
          </p>
          {workContext?.grapeVariety && (
            <p className="text-xs text-gray-400 mt-1">Grape mastery applies for {workContext.grapeVariety}.</p>
          )}
        </div>

        {/* Staff List */}
        <div className="p-3 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-white text-sm sm:text-base">Available Staff ({allStaff.length})</h3>
          </div>

          {allStaff.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <p>No staff available.</p>
              <p className="text-sm mt-2">Hire staff from the Staff page to assign them to activities.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card Layout */}
              <div className="block sm:hidden space-y-3">
                {/* Mobile Assign All Button */}
                <div className="flex justify-between items-center mb-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                    className="bg-gray-700 text-white hover:bg-gray-600 border-gray-600"
                  >
                    {selectAll ? 'Deselect All' : 'Select All'}
                  </Button>
                  <span className="text-xs text-gray-400">
                    {selectedStaffIds.length} of {allStaff.length} selected
                  </span>
                </div>
                {allStaff.map(staff => {
                  const skillInfo = getSkillLevelInfo(staff.skillLevel);
                  const isSelected = selectedStaffIds.includes(staff.id);

                  return (
                    <div
                      key={staff.id}
                      className={`bg-gray-800 rounded-lg p-4 border-2 transition-all ${isSelected ? 'border-blue-500 bg-blue-900/20' : 'border-gray-700'
                        }`}
                    >
                      <div className="flex flex-wrap gap-2 items-start justify-between mb-3 lg:flex-nowrap lg:gap-0">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className={`${getFlagIcon(staff.nationality)} text-base flex-shrink-0`}></span>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-white break-words">{staff.name}</div>
                            <div className="text-xs text-gray-400">{skillInfo.name}</div>
                            <div className="text-xs text-gray-500">{staff.nationality}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs text-gray-300">{formatNumber(staff.wage, { currency: true })}/wk</span>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleStaff(staff.id)}
                            aria-label={`Assign ${staff.name}`}
                            className="max-lg:h-6 max-lg:w-6 rounded border-gray-500 bg-gray-700"
                          />
                        </div>
                      </div>

                      <div className="mb-3">
                        {renderSkillBars(staff)}
                      </div>

                      <div className="mt-2">{renderActivityBonuses(staff)}</div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table Layout */}
              <div className="hidden sm:block bg-gray-800 rounded-lg overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-gray-700">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-300">Name</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-300">Nationality</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-300">Skills</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-300">Task Mastery</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-300">Activity Bonus</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-300">Wage</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-300">
                        <input
                          type="checkbox"
                          checked={selectAll}
                          onChange={handleSelectAll}
                          aria-label="Select all staff"
                          className="max-lg:h-6 max-lg:w-6 rounded border-gray-500 bg-gray-700"
                        />
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-700">
                    {allStaff.map(staff => {
                      const skillInfo = getSkillLevelInfo(staff.skillLevel);

                      return (
                        <tr key={staff.id} className="hover:bg-gray-750 transition-colors">
                          <td className="px-4 py-3 text-sm text-white">
                            <div className="flex items-center gap-2">
                              <span className={`${getFlagIcon(staff.nationality)} text-base`}></span>
                              <div>
                                <div>{staff.name}</div>
                                <div className="text-xs text-gray-400">{skillInfo.name}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-300">{staff.nationality}</td>
                          <td className="px-4 py-3">{renderSkillBars(staff)}</td>
                          <td className="px-4 py-3 text-sm text-gray-300">{renderActivityBonuses(staff)}</td>
                          <td className="px-4 py-3">{renderActivityBonuses(staff)}</td>
                          <td className="px-4 py-3 text-sm text-gray-300 text-right">{formatNumber(staff.wage, { currency: true })}/wk</td>
                          <td className="px-4 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={selectedStaffIds.includes(staff.id)}
                              onChange={() => handleToggleStaff(staff.id)}
                              aria-label={`Assign ${staff.name}`}
                              className="max-lg:h-6 max-lg:w-6 rounded border-gray-500 bg-gray-700"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        </div>
        {/* Footer */}
        <div className="shrink-0 max-lg:[&_button]:min-h-11 flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 p-3 sm:p-6 border-t border-gray-700">
          <Button
            variant="outline"
            onClick={onClose}
            className="bg-gray-700 text-white hover:bg-gray-600 border-gray-600 text-sm sm:text-base"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm sm:text-base"
          >
            Assign {selectedStaffIds.length} Staff
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

