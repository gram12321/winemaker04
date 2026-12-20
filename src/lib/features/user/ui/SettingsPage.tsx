import { useState, useEffect } from 'react';
import { useLoadingState } from '@/hooks';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Switch, Label, Badge } from '@/components/ui';
import { Settings as SettingsIcon, Bell, Shield, Filter, Trash2, RotateCcw } from 'lucide-react';
import { toast } from '@/lib/utils/toast';
import { userFeature } from '@/lib/features/user';
import type { PlayerNotificationFilter, PlayerSettingsPageInput } from '@/lib/features/user';

interface SimpleSettings {
  showNotifications: boolean;
}

export function Settings({ currentCompany, notificationFilters: notificationFilterActions, onBack, onSignOut }: PlayerSettingsPageInput) {
  const { isLoading, withLoading } = useLoadingState();
  const [settings, setSettings] = useState<SimpleSettings>({
    showNotifications: true
  });
  const [notificationFilters, setNotificationFilters] = useState<PlayerNotificationFilter[]>([]);

  useEffect(() => {
    if (currentCompany) {
      loadLocalSettings();
      loadNotificationFilters();
    }
  }, [currentCompany, notificationFilterActions]);

  const loadLocalSettings = () => {
    try {
      setSettings({ showNotifications: userFeature.preferences.getForCompany(currentCompany!.id).toastNotifications });
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const loadNotificationFilters = () => {
    try {
      setNotificationFilters(notificationFilterActions.getAll());
    } catch (error) {
      console.error('Error loading notification filters:', error);
    }
  };

  const saveSettings = (updates: Partial<SimpleSettings>) => withLoading(async () => {
    if (!currentCompany) return;

    const updatedSettings = { ...settings, ...updates };
    
    userFeature.preferences.setToastEnabled(currentCompany.id, updatedSettings.showNotifications);
    
    setSettings(updatedSettings);
  });

  const handleNotificationToggle = (checked: boolean) => {
    saveSettings({ showNotifications: checked });
  };

  const handleRemoveFilter = (filterId: string) => {
    try {
      notificationFilterActions.remove(filterId);
      loadNotificationFilters();
      toast({
        title: "Filter Removed",
        description: "Notification filter has been removed",
        variant: "default"
      });
    } catch (error) {
      console.error('Error removing filter:', error);
      toast({
        title: "Error",
        description: "Failed to remove filter",
        variant: "destructive"
      });
    }
  };

  const handleClearAllFilters = () => {
    try {
      notificationFilterActions.clear();
      loadNotificationFilters();
      toast({
        title: "Filters Cleared",
        description: "All notification filters have been removed. You will now receive all notifications.",
        variant: "default"
      });
    } catch (error) {
      console.error('Error clearing filters:', error);
      toast({
        title: "Error",
        description: "Failed to clear filters",
        variant: "destructive"
      });
    }
  };

  const handleToggleBlockFromHistory = (filterId: string, currentValue: boolean) => {
    try {
      notificationFilterActions.setHistoryBlocked(filterId, !currentValue);
      
      // Reload filters to refresh UI
      loadNotificationFilters();
      
      toast({
        title: "Filter Updated",
        description: !currentValue 
          ? "This notification will now be completely silenced (no history)" 
          : "This notification will now appear in history (but no toast)",
        variant: "default"
      });
    } catch (error) {
      console.error('Error toggling filter:', error);
      toast({
        title: "Error",
        description: "Failed to update filter",
        variant: "destructive"
      });
    }
  };


  if (!currentCompany) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>No Active Company</CardTitle>
            <CardDescription>
              You need to select a company to access settings
            </CardDescription>
          </CardHeader>
          <CardContent>
            {onBack && (
              <Button onClick={onBack} className="w-full">
                Back
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6 break-words">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-nowrap lg:gap-0">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-800 flex items-center gap-3">
            <SettingsIcon className="h-8 w-8" />
            Settings
          </h2>
          <p className="text-muted-foreground mt-1">
            Configure your game preferences for {currentCompany.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onBack && (
            <Button variant="outline" onClick={onBack}>
              Back
            </Button>
          )}
          {onSignOut && (
            <Button variant="destructive" onClick={onSignOut}>
              Log out player
            </Button>
          )}
        </div>
      </div>

        <div className="min-w-0 space-y-6 break-words">
          {/* Notifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notifications
              </CardTitle>
              <CardDescription>
                Control popup notifications and alerts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-nowrap lg:gap-0">
                <div className="space-y-0.5">
                  <Label htmlFor="show-notifications">Show Notifications</Label>
                  <p className="text-sm text-muted-foreground">
                    Enable or disable popup notifications
                  </p>
                </div>
                <Switch
                  id="show-notifications"
                  className="shrink-0"
                  checked={settings.showNotifications}
                  onCheckedChange={handleNotificationToggle}
                  disabled={isLoading}
                />
              </div>
            </CardContent>
          </Card>

          {/* Notification Filters */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-nowrap lg:gap-0">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Filter className="h-5 w-5" />
                    Notification Filters
                  </CardTitle>
                  <CardDescription>
                    Manage blocked notification sources and categories
                  </CardDescription>
                </div>
                {notificationFilters.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearAllFilters}
                    className="max-lg:min-h-11 gap-2"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset to Default
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {notificationFilters.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Filter className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p className="font-medium">No notification filters active</p>
                  <p className="text-sm mt-1">
                    You're receiving all notifications. Use the Shield icon on notifications to block specific sources or categories.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {notificationFilters.map((filter) => (
                    <div
                      key={filter.id}
                      className="p-3 border rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex min-w-0 items-start gap-3 flex-1">
                          {filter.type === 'origin' ? (
                            <Shield className="h-5 w-5 text-orange-600" />
                          ) : (
                            <Filter className="h-5 w-5 text-purple-600" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <Badge variant={filter.type === 'origin' ? 'secondary' : 'outline'}>
                                {filter.type === 'origin' ? 'Origin' : 'Category'}
                              </Badge>
                              <span className="font-medium text-sm">{filter.value}</span>
                            </div>
                            {filter.description && (
                              <p className="text-xs text-muted-foreground">
                                {filter.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${filter.value} notification filter`}
                          onClick={() => handleRemoveFilter(filter.id)}
                          className="max-lg:min-h-11 max-lg:min-w-11 shrink-0 text-red-600 hover:text-red-800 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      
                      {/* Block from history toggle */}
                      <div className="flex items-center justify-between gap-3 pt-2 border-t sm:pl-8">
                        <div className="space-y-0.5">
                          <Label htmlFor={`block-history-${filter.id}`} className="text-xs font-medium">
                            {filter.blockFromHistory ? '🔇 Completely Silenced' : '📝 Saved to History'}
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            {filter.blockFromHistory 
                              ? 'Not shown as toast and not saved in notification history' 
                              : 'Hidden from toasts but still saved in notification history'}
                          </p>
                        </div>
                        <Switch
                          id={`block-history-${filter.id}`}
                          aria-label={`Completely silence ${filter.value} notifications`}
                          className="shrink-0"
                          checked={filter.blockFromHistory ?? false}
                          onCheckedChange={() => handleToggleBlockFromHistory(filter.id, filter.blockFromHistory ?? false)}
                          disabled={isLoading}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="text-xs text-muted-foreground mt-4 p-3 bg-blue-50 rounded-md border border-blue-100">
                    <p className="font-medium mb-1">💡 Tip:</p>
                    <p>
                      By default, blocked notifications are hidden from toasts but still saved in notification history. 
                      Use the toggle to completely silence them (no toast + no history). 
                      Click the trash icon to re-enable specific notifications.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

      </div>

      {/* Save Status */}
      {isLoading && (
        <div role="status" className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 sm:left-auto">
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-2 text-sm">
                <SettingsIcon className="h-4 w-4 animate-spin" />
                Saving settings...
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
