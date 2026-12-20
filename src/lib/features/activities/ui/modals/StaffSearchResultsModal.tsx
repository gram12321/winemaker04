import { Dialog, DialogContent, DialogTitle } from '@/components/ui/shadCN/dialog';
import React, { useState, useEffect } from 'react';
import { Staff } from '@/lib/types/types';
import { getSkillLevelInfo, SPECIALIZED_ROLES } from '@/lib/constants/staffConstants';
import { formatNumber, getFlagIcon, getColorClass, setModalMinimized } from '@/lib/utils';
import { staffFeature } from '@/lib/features/staff';
import { Button, Badge, WarningModal } from '@/components/ui';
import { startHiringProcess, clearPendingCandidates } from '@/lib/features/activities/services/activitymanagers/staffSearchManager';
import { Minimize2 } from 'lucide-react';

interface StaffSearchResultsModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: Staff[];
}

/**
 * Modal displaying staff search results
 * Shows all generated candidates with option to hire each
 * Removes candidates from list when hired to prevent duplicate hires
 */
export const StaffSearchResultsModal: React.FC<StaffSearchResultsModalProps> = ({
  isOpen,
  onClose,
  candidates
}) => {
  // Track which candidates have been hired (by ID)
  const [hiredCandidateIds, setHiredCandidateIds] = useState<Set<string>>(new Set());
  // Track which candidate is selected for preview
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  // Track if modal is minimized
  const [isMinimized, setIsMinimized] = useState(false);
  
  // Filter out candidates that have already been hired
  const availableCandidates = candidates?.filter(c => !hiredCandidateIds.has(c.id)) || [];
  
  // Auto-select first available candidate when modal opens or when candidates change
  useEffect(() => {
    if (availableCandidates.length > 0 && !selectedCandidateId) {
      setSelectedCandidateId(availableCandidates[0].id);
    } else if (availableCandidates.length > 0 && selectedCandidateId && !availableCandidates.find(c => c.id === selectedCandidateId)) {
      // If currently selected candidate was hired, select the first available one
      setSelectedCandidateId(availableCandidates[0].id);
    } else if (availableCandidates.length === 0) {
      // No candidates available, clear selection
      setSelectedCandidateId(null);
    }
  }, [availableCandidates, selectedCandidateId]);

  if (!isOpen || !candidates || candidates.length === 0) return null;

  const handleHire = async (candidate: Staff) => {
    const activityId = await startHiringProcess(candidate);
    if (activityId) {
      // Mark this candidate as hired (remove from available list)
      setHiredCandidateIds(prev => new Set([...prev, candidate.id]));
    }
  };

  const handleMinimize = () => {
    setIsMinimized(true);
    setModalMinimized('staff', true, handleRestore);
  };

  const handleRestore = () => {
    setIsMinimized(false);
    setModalMinimized('staff', false);
  };

  const handleClose = () => {
    clearPendingCandidates();
    setHiredCandidateIds(new Set()); // Reset hired list
    setSelectedCandidateId(null); // Reset selected candidate
    setIsMinimized(false); // Reset minimized state
    setModalMinimized('staff', false); // Clear from global state
    onClose();
  };

  const handleCandidateSelect = (candidateId: string) => {
    setSelectedCandidateId(candidateId);
  };

  // Get the selected candidate for preview
  const selectedCandidate = selectedCandidateId 
    ? candidates.find(c => c.id === selectedCandidateId)
    : null;

  // If all candidates have been hired, show completion message
  if (availableCandidates.length === 0 && hiredCandidateIds.size > 0) {
    return (
      <WarningModal
        isOpen={true}
        onClose={handleClose}
        severity="info"
        title="All Candidates Hired!"
        message={`You've hired all ${hiredCandidateIds.size} candidate${hiredCandidateIds.size !== 1 ? 's' : ''} from this search.`}
        actions={[
          {
            label: 'Close',
            onClick: handleClose,
            variant: 'default'
          }
        ]}
      />
    );
  }

  // If minimized, don't render the modal (will be handled by restore button in GlobalSearchResultsDisplay)
  if (isMinimized) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
      <DialogContent overlayClassName="lg:bg-black/50" onPointerDownOutside={(event) => event.preventDefault()} aria-describedby={undefined} className="bg-gray-900 rounded-lg shadow-lg w-full max-w-5xl short-screen-form overflow-hidden flex flex-col scrollbar-styled w-[calc(100%-1rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem)] lg:max-h-[90vh] min-w-0 gap-0 p-0 [&>button]:text-gray-200">
        {/* Header */}
        <div className="flex justify-between items-start shrink-0 gap-3 p-4 pr-16 sm:p-6 sm:pr-16 border-b border-gray-700">
          <div>
            <DialogTitle className="text-xl sm:text-2xl font-bold text-white">Staff Search Results</DialogTitle>
            <p className="text-sm text-gray-400 mt-1">
              {availableCandidates.length} candidate{availableCandidates.length !== 1 ? 's' : ''} available
              {hiredCandidateIds.size > 0 && ` (${hiredCandidateIds.size} already hired)`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleMinimize}
              aria-label="Minimize results"
              className="inline-flex max-lg:min-h-11 max-lg:min-w-11 items-center justify-center text-gray-400 hover:text-white rounded transition-colors"
              title="Minimize"
            >
              <Minimize2 className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Two Column Layout */}
        <div className="min-h-0 flex-1 flex flex-col overflow-y-auto overscroll-contain md:flex-row md:overflow-hidden">
          {/* Left Column - Candidate List */}
          <div className="w-full max-h-60 shrink-0 border-b border-gray-700 overflow-y-auto scrollbar-styled md:max-h-none md:w-1/2 md:shrink md:border-b-0 md:border-r">
            <div className="p-4">
              <h3 className="text-lg font-semibold text-white mb-4">Available Candidates</h3>
              <div className="space-y-2">
                {availableCandidates.map((candidate, index) => {
                  const skillInfo = getSkillLevelInfo(candidate.skillLevel);
                  const isSelected = selectedCandidateId === candidate.id;
                  
                  return (
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      key={candidate.id || index} 
                      className={`block w-full min-w-0 text-left break-words p-3 rounded-lg border cursor-pointer transition-colors ${
                        isSelected 
                          ? 'bg-blue-600 border-blue-500' 
                          : 'bg-gray-800 border-gray-700 hover:bg-gray-750'
                      }`}
                      onClick={() => handleCandidateSelect(candidate.id)}
                    >
                      <div className="flex flex-wrap gap-2 items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className={`${getFlagIcon(candidate.nationality)} text-lg`}></span>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-white">{candidate.name}</div>
                            <div className="text-xs text-gray-400">{skillInfo.name}</div>
                            {candidate.specializedRoles.length > 0 && (
                              <div className="text-xs text-amber-300 mt-1">{candidate.specializedRoles.map(role => SPECIALIZED_ROLES[role].title).join(', ')}</div>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-medium text-white">{formatNumber(candidate.wage, { currency: true })}</div>
                          <div className="text-xs text-gray-400">per week</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column - Candidate Preview */}
          <div className="min-w-0 break-words w-full shrink-0 scrollbar-styled md:w-1/2 md:shrink md:overflow-y-auto">
            {selectedCandidate ? (
              <div className="p-4 sm:p-6">
                <h3 className="text-lg font-semibold text-white mb-6">Candidate Preview</h3>
                
                <div className="space-y-6">
                  {/* Personal Information */}
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <h4 className="text-sm font-medium text-white mb-4">Personal Information</h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Name:</span>
                        <div className="flex items-center gap-2">
                          <span className={`${getFlagIcon(selectedCandidate.nationality)} text-base`}></span>
                          <span className="text-white font-medium">{selectedCandidate.name}</span>
                        </div>
                      </div>
                      {selectedCandidate.specializedRoles.length > 0 && (
                        <div className="flex justify-between gap-3">
                          <span className="text-gray-400">Broad roles:</span>
                          <div className="flex flex-wrap gap-1 justify-end">
                            {selectedCandidate.specializedRoles.map(role => <Badge key={role} variant="secondary" className="text-xs bg-amber-600 text-white" title={SPECIALIZED_ROLES[role].description}>{SPECIALIZED_ROLES[role].title}</Badge>)}
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Nationality:</span>
                        <span className="text-white">{selectedCandidate.nationality}</span>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Skill Level:</span>
                        <Badge variant="outline" className={`text-xs bg-gray-600 text-white border-gray-500 ${getColorClass(selectedCandidate.skillLevel)}`}>
                          {getSkillLevelInfo(selectedCandidate.skillLevel).name} ({formatNumber(selectedCandidate.skillLevel * 100, { smartDecimals: true })}%)
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {/* Skills */}
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <h4 className="text-sm font-medium text-white mb-4">Skills</h4>
                    {staffFeature.ui.renderSkillBars({ staff: selectedCandidate })}
                    <p className="text-xs text-gray-400 mt-3">
                      Skills are randomly generated based on the skill level. Higher skill level means better overall skills.
                    </p>
                  </div>

                  {/* Weekly Wage */}
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <h4 className="text-sm font-medium text-white mb-4">Weekly Wage</h4>
                    <div className="bg-green-600 rounded-lg p-4 text-center">
                      <div className={`text-3xl font-bold ${staffFeature.wages.getColorClass(selectedCandidate.wage, 'weekly')}`}>
                        {formatNumber(selectedCandidate.wage, { currency: true })}
                      </div>
                      <div className="text-sm text-green-100 mt-2">
                        Wage is calculated based on average skill level. Paid seasonally (12 weeks).
                      </div>
                    </div>
                  </div>

                  {/* Hire Button */}
                  <div className="pt-4">
                    <Button 
                      className="w-full bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => handleHire(selectedCandidate)}
                    >
                      Hire {selectedCandidate.name}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 flex items-center justify-center h-full">
                <div className="text-center text-gray-400">
                  <div className="text-lg mb-2">Select a candidate</div>
                  <div className="text-sm">Choose a candidate from the list to view details</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center p-4 sm:p-6 border-t max-lg:[&_button]:min-h-11 border-gray-700">
          <div className="text-sm text-gray-400">
            <span className="font-medium text-white">{availableCandidates.length}</span> candidate{availableCandidates.length !== 1 ? 's' : ''} remaining
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleMinimize}
              className="bg-gray-700 text-white hover:bg-gray-600 border-gray-600 flex items-center gap-2"
            >
              <Minimize2 className="h-4 w-4" />
              Minimize
            </Button>
            <Button
              variant="outline"
              onClick={handleClose}
              className="bg-gray-700 text-white hover:bg-gray-600 border-gray-600"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

