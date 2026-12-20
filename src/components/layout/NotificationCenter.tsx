import { useState, useEffect } from 'react';
import { CardContent, CardHeader, CardFooter, Button, Badge, Dialog, DialogContent, DialogTitle, DialogDescription, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui";
import { InfoIcon, X, Trash2, Eye, Filter, Shield, VolumeX, MoreVertical } from 'lucide-react';
import { cn, formatGameDate } from "@/lib/utils/utils";
import { NotificationCategory } from "@/lib/types/types";
import { getTailwindClasses } from "@/lib/utils/colorMapping";
import { notificationService } from "@/lib/services/core/notificationService";
import { getGameState } from "@/lib/services/core/gameState";
import { SEASON_ORDER } from "@/lib/constants";

// Removed NotificationType - using category as the meaningful identifier

export interface PlayerNotification {
  id: string;
  gameWeek: number;
  gameSeason: string;
  gameYear: number;
  text: string;
  origin: string;
  userFriendlyOrigin: string;
  category: NotificationCategory;
  isRead?: boolean;
  isDismissed?: boolean;
}

interface NotificationCenterProps {
  onClose?: () => void;
  isOpen?: boolean;
}

export function NotificationCenter({ onClose, isOpen = false }: NotificationCenterProps) {
  const [messages, setMessages] = useState<PlayerNotification[]>(notificationService.getMessages());
  const [isHistoryOpen, setIsHistoryOpen] = useState(isOpen);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    notificationService.ensureInitialized();
    const listener = (updated: PlayerNotification[]) => {
      setMessages([...updated]);
    };
    notificationService.addListener(listener);
    return () => {
      notificationService.removeListener(listener);
    };
  }, []);

  useEffect(() => {
    setIsHistoryOpen(isOpen);
  }, [isOpen]);

  // Get notification icon with category-based coloring
  const getNotificationIcon = (category: NotificationCategory) => {
    const classes = getTailwindClasses(category);
    return <InfoIcon className={cn("h-4 w-4", classes.icon)} />;
  };

  const handleClose = () => {
    setIsHistoryOpen(false);
    if (onClose) onClose();
  };

  const handleDismiss = (id: string) => {
    notificationService.dismissMessage(id);
  };

  const handleMarkAsRead = (id: string) => {
    notificationService.markAsRead(id);
  };

  const handleClearAll = () => {
    notificationService.clearMessages();
  };

  const handleMarkAllAsRead = () => {
    notificationService.markAllAsRead();
  };

  const handleToggleShowAll = () => {
    setShowAll(!showAll);
  };

  const handleBlockThisOrigin = (origin?: string) => {
    if (origin) {
      notificationService.blockNotificationOrigin(origin);
      // UI feedback handled by global toast inside service when messages are added
    } else {
      // No-op: insufficient data
    }
  };

  const handleBlockThisCategory = (category?: string) => {
    if (category) {
      notificationService.blockNotificationCategory(category);
      // UI feedback optional here
    } else {
      // No-op
    }
  };

  const handleBlockThisOriginFromHistory = (origin?: string) => {
    if (origin) {
      notificationService.blockNotificationOrigin(origin, true);
      // UI feedback handled by global toast inside service when messages are added
    } else {
      // No-op: insufficient data
    }
  };

  const handleBlockThisCategoryFromHistory = (category?: string) => {
    if (category) {
      notificationService.blockNotificationCategory(category, true);
      // UI feedback optional here
    } else {
      // No-op
    }
  };

  // Filter and sort notifications by game time (most recent first)
  const filteredMessages = messages
    .filter(msg => !msg.isDismissed)
    .sort((a, b) => {
      // Sort by year, then season, then week (descending)
      if (a.gameYear !== b.gameYear) return b.gameYear - a.gameYear;
      const aSeasonIndex = SEASON_ORDER.indexOf(a.gameSeason as typeof SEASON_ORDER[number]);
      const bSeasonIndex = SEASON_ORDER.indexOf(b.gameSeason as typeof SEASON_ORDER[number]);
      if (aSeasonIndex !== bSeasonIndex) return bSeasonIndex - aSeasonIndex;
      return b.gameWeek - a.gameWeek;
    });

  const recentMessages = showAll ? filteredMessages : filteredMessages.slice(0, 5);
  const unreadCount = filteredMessages.filter(msg => !msg.isRead).length;

  // Check if notification is old (more than 1 game year ago)
  const isOldNotification = (_gameWeek: number, gameSeason: string, gameYear: number) => {
    const currentGameState = getGameState();
    const currentSeason = currentGameState.season || 'Spring';
    const currentYear = currentGameState.currentYear || 2024;
    
    // Consider old if more than 1 year behind
    if (currentYear - gameYear > 1) return true;
    if (currentYear - gameYear === 1) {
      // If exactly 1 year behind, check if it's significantly behind
      const currentSeasonIndex = SEASON_ORDER.indexOf(currentSeason as typeof SEASON_ORDER[number]);
      const notificationSeasonIndex = SEASON_ORDER.indexOf(gameSeason as typeof SEASON_ORDER[number]);
      
      // If we're in a much later season, it's old
      if (currentSeasonIndex - notificationSeasonIndex > 2) return true;
    }
    return false;
  };

  return (
    <Dialog open={isHistoryOpen} onOpenChange={open => { if (!open) handleClose(); }}>
      <DialogContent
        overlayClassName="bg-black/45 lg:bg-transparent"
        className="bottom-[env(safe-area-inset-bottom)] top-auto flex max-h-[min(90dvh,42rem)] w-full translate-y-0 flex-col gap-0 overflow-hidden rounded-t-xl bg-card p-0 text-card-foreground lg:bottom-auto lg:top-16 lg:max-h-[min(80dvh,calc(100dvh-5rem))] lg:w-[95%] lg:rounded-xl [&>button]:hidden"
      >
        <CardHeader className="shrink-0 p-3 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div>
              <DialogTitle className="text-lg lg:text-xl">Notifications</DialogTitle>
              <DialogDescription>{unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}</DialogDescription>
            </div>
            <div className="flex gap-1 lg:gap-2">
              {unreadCount > 0 && (
                <Button variant="outline" size="sm" onClick={handleMarkAllAsRead} className="text-xs max-lg:size-11" aria-label="Mark all notifications as read">
                  <Eye className="lg:mr-1" /><span className="hidden lg:inline">Mark all read</span>
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={handleClearAll} className="text-xs max-lg:size-11" aria-label="Clear all notifications">
                <Trash2 className="lg:mr-1" /><span className="hidden lg:inline">Clear all</span>
              </Button>
            </div>
          </div>
        </CardHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain scrollbar-styled lg:h-[50vh]">
          <CardContent className="space-y-3 p-3 pt-1 lg:p-4">
            {filteredMessages.length === 0 && <p className="py-8 text-center text-gray-500">No notifications</p>}
            {recentMessages.map(message => {
              const isOld = isOldNotification(message.gameWeek, message.gameSeason, message.gameYear);
              const classes = getTailwindClasses(message.category);
              const actions = [
                ...(!message.isRead ? [{ label: 'Mark as read', icon: Eye, color: 'text-blue-600 hover:text-blue-800', run: () => handleMarkAsRead(message.id) }] : []),
                ...(message.origin ? [{ label: `Block notifications from ${message.userFriendlyOrigin || message.origin} (save to history)`, icon: Shield, color: 'hover:text-orange-600', run: () => handleBlockThisOrigin(message.origin) }] : []),
                ...(message.category ? [{ label: `Block all ${message.category} notifications (save to history)`, icon: Filter, color: 'hover:text-purple-600', run: () => handleBlockThisCategory(message.category) }] : []),
                ...(message.origin ? [{ label: `Completely silence notifications from ${message.userFriendlyOrigin || message.origin} (no history)`, icon: VolumeX, color: 'hover:text-red-600', run: () => handleBlockThisOriginFromHistory(message.origin) }] : []),
                ...(message.category ? [{ label: `Completely silence all ${message.category} notifications (no history)`, icon: VolumeX, color: 'hover:text-red-600', run: () => handleBlockThisCategoryFromHistory(message.category) }] : []),
                { label: 'Dismiss notification', icon: X, color: 'hover:text-red-600', run: () => handleDismiss(message.id) },
              ];
              return (
                <div key={message.id} className={cn(
                  'flex items-start gap-2 rounded-md border p-2 text-sm transition-all lg:p-3 lg:text-base',
                  classes.background, classes.border, classes.text, isOld && 'opacity-60', !message.isRead && `ring-2 ${classes.ring}`
                )}>
                  <div className="mt-0.5">{getNotificationIcon(message.category)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between">
                      <Badge variant="outline" className={cn('mb-1 text-xs lg:text-sm', classes.badge)}>
                        {formatGameDate(message.gameWeek, message.gameSeason, message.gameYear)}
                      </Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-11 shrink-0 lg:hidden"
                            aria-label={`Actions for notification from ${message.userFriendlyOrigin || message.origin || 'game'}`}>
                            <MoreVertical />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-64 max-w-[90vw]">
                          {actions.map(({ label, run }) => (
                            <DropdownMenuItem key={label} onSelect={run} className="min-h-11">{label}</DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <div className="hidden gap-1 lg:flex">
                        {actions.map(({ label, icon: Icon, run, color }) => (
                          <Button key={label} variant="ghost" size="sm" onClick={run} aria-label={label} title={label}
                            className={cn('size-6 p-0 text-gray-500', color)}>
                            <Icon className="size-3" />
                          </Button>
                        ))}
                      </div>
                    </div>
                    <p className={cn('whitespace-pre-line break-words', isOld && 'text-gray-600')}>{message.text}</p>
                  </div>
                </div>
              );
            })}
            {filteredMessages.length > 5 && (
              <div className="pt-4 text-center">
                <Button variant="outline" size="sm" onClick={handleToggleShowAll} className="h-auto max-w-full whitespace-normal text-xs max-lg:min-h-11 lg:h-8">
                  {showAll ? 'Show less' : `View all notifications (${filteredMessages.length - 5} more)`}
                </Button>
              </div>
            )}
          </CardContent>
        </div>
        <CardFooter className="shrink-0 justify-between border-t p-3 lg:px-6 lg:py-4">
          <span className="text-xs text-gray-500">{filteredMessages.length} total notifications</span>
          <Button variant="outline" onClick={handleClose} className="max-lg:min-h-11">Close</Button>
        </CardFooter>
      </DialogContent>
    </Dialog>
  );
}

export function useNotifications() {
  const [messages, setMessages] = useState<PlayerNotification[]>(notificationService.getMessages());
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  useEffect(() => {
    notificationService.ensureInitialized();
    const listener = (updated: PlayerNotification[]) => {
      setMessages([...updated]);
    };
    notificationService.addListener(listener);
    return () => {
      notificationService.removeListener(listener);
    };
  }, []);

  const openHistory = () => setIsHistoryOpen(true);
  const closeHistory = () => setIsHistoryOpen(false);

  // Calculate unread count
  const unreadCount = messages.filter(msg => !msg.isRead && !msg.isDismissed).length;

  return {
    messages,
    unreadCount,
    isHistoryOpen,
    openHistory,
    closeHistory,
    addMessage: notificationService.addMessage.bind(notificationService),
    clearMessages: notificationService.clearMessages.bind(notificationService),
    dismissMessage: notificationService.dismissMessage.bind(notificationService),
    markAsRead: notificationService.markAsRead.bind(notificationService),
    markAllAsRead: notificationService.markAllAsRead.bind(notificationService),
    // Removed info/warning/error/success methods - use addMessage directly
    // Filter management
    getFilters: notificationService.getFilters.bind(notificationService),
    addFilter: notificationService.addFilter.bind(notificationService),
    removeFilter: notificationService.removeFilter.bind(notificationService),
    updateFilter: notificationService.updateFilter.bind(notificationService),
    blockNotificationOrigin: notificationService.blockNotificationOrigin.bind(notificationService),
    blockNotificationCategory: notificationService.blockNotificationCategory.bind(notificationService)
  };
}


