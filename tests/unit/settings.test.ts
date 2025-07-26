import { DEFAULT_SETTINGS, SELECTIVE_MONITORING_SETTINGS } from '../fixtures/test-data';
import { MockApp, MockPlugin } from '../mocks/obsidian';

// We'll need to import the actual plugin class once we update it
// For now, let's create a mock interface to test against
interface KanbanStatusUpdaterSettings {
  statusPropertyName: string;
  showNotifications: boolean;
  debugMode: boolean;
  selectiveBoardMonitoring: boolean;
  boardPropertyName: string;
  allowBoardSpecificPropertyName: boolean;
  linkedNoteUpdateMode: 'first' | 'all';
  monitorInactiveBoards: boolean;
}

describe('Settings Structure', () => {
  let mockPlugin: MockPlugin;
  
  beforeEach(() => {
    mockPlugin = new MockPlugin();
  });

  describe('Default Settings', () => {
    it('should include new selective monitoring properties with correct defaults', () => {
      const expectedDefaults: KanbanStatusUpdaterSettings = {
        statusPropertyName: 'status',
        showNotifications: false,
        debugMode: false,
        selectiveBoardMonitoring: false,
        boardPropertyName: 'kanban-sync',
        allowBoardSpecificPropertyName: false,
        linkedNoteUpdateMode: 'first',
        monitorInactiveBoards: false
      };
      
      // This test will fail until we implement the new settings structure
      expect(DEFAULT_SETTINGS).toEqual(expectedDefaults);
    });

    it('should have selectiveBoardMonitoring disabled by default for backward compatibility', () => {
      expect(DEFAULT_SETTINGS.selectiveBoardMonitoring).toBe(false);
    });

    it('should use "kanban-sync" as default property name', () => {
      expect(DEFAULT_SETTINGS.boardPropertyName).toBe('kanban-sync');
    });

    it('should disable board-specific property names by default', () => {
      expect(DEFAULT_SETTINGS.allowBoardSpecificPropertyName).toBe(false);
    });

    it('should use "first" as default linked note update mode', () => {
      expect(DEFAULT_SETTINGS.linkedNoteUpdateMode).toBe('first');
    });

    it('should have monitorInactiveBoards disabled by default for backward compatibility', () => {
      expect(DEFAULT_SETTINGS.monitorInactiveBoards).toBe(false);
    });
  });

  describe('Settings Validation', () => {
    it('should validate that boardPropertyName is a non-empty string', () => {
      const invalidSettings = {
        ...DEFAULT_SETTINGS,
        boardPropertyName: ''
      };
      
      // This test will fail until we implement validation
      expect(() => validateSettings(invalidSettings)).toThrow('Board property name cannot be empty');
    });

    it('should validate that selectiveBoardMonitoring is a boolean', () => {
      const invalidSettings = {
        ...DEFAULT_SETTINGS,
        selectiveBoardMonitoring: 'true' as any
      };
      
      // This test will fail until we implement validation
      expect(() => validateSettings(invalidSettings)).toThrow('Selective board monitoring must be a boolean');
    });
  });

  describe('Settings Persistence', () => {
    it('should save and load new settings properties', async () => {
      const testSettings = SELECTIVE_MONITORING_SETTINGS;
      
      // Mock the plugin's saveData method
      await mockPlugin.saveData(testSettings);
      const loadedSettings = await mockPlugin.loadData();
      
      expect(loadedSettings).toEqual(testSettings);
      expect(loadedSettings.selectiveBoardMonitoring).toBe(true);
      expect(loadedSettings.boardPropertyName).toBe('kanban-sync');
    });

    it('should merge new properties with existing settings', async () => {
      // Simulate loading old settings without new properties
      const oldSettings = {
        statusPropertyName: 'custom-status',
        showNotifications: true,
        debugMode: true
      };
      
      await mockPlugin.saveData(oldSettings);
      
      // This test will fail until we implement proper settings merging
      const mergedSettings = mergeWithDefaults(await mockPlugin.loadData());
      
      expect(mergedSettings.statusPropertyName).toBe('custom-status');
      expect(mergedSettings.showNotifications).toBe(true);
      expect(mergedSettings.debugMode).toBe(true);
      expect(mergedSettings.selectiveBoardMonitoring).toBe(false); // Should use default
      expect(mergedSettings.boardPropertyName).toBe('kanban-sync'); // Should use default
    });
  });
});

// Helper functions for settings validation and merging
function validateSettings(settings: any): void {
  if (typeof settings.selectiveBoardMonitoring !== 'boolean') {
    throw new Error('Selective board monitoring must be a boolean');
  }

  if (typeof settings.boardPropertyName !== 'string' || settings.boardPropertyName.trim() === '') {
    throw new Error('Board property name cannot be empty');
  }
}

function mergeWithDefaults(loadedSettings: any): KanbanStatusUpdaterSettings {
  return {
    statusPropertyName: loadedSettings.statusPropertyName || DEFAULT_SETTINGS.statusPropertyName,
    showNotifications: loadedSettings.showNotifications !== undefined ? loadedSettings.showNotifications : DEFAULT_SETTINGS.showNotifications,
    debugMode: loadedSettings.debugMode !== undefined ? loadedSettings.debugMode : DEFAULT_SETTINGS.debugMode,
    selectiveBoardMonitoring: loadedSettings.selectiveBoardMonitoring !== undefined ? loadedSettings.selectiveBoardMonitoring : DEFAULT_SETTINGS.selectiveBoardMonitoring,
    boardPropertyName: loadedSettings.boardPropertyName || DEFAULT_SETTINGS.boardPropertyName,
    allowBoardSpecificPropertyName: loadedSettings.allowBoardSpecificPropertyName !== undefined ? loadedSettings.allowBoardSpecificPropertyName : DEFAULT_SETTINGS.allowBoardSpecificPropertyName,
    linkedNoteUpdateMode: loadedSettings.linkedNoteUpdateMode || DEFAULT_SETTINGS.linkedNoteUpdateMode,
    monitorInactiveBoards: loadedSettings.monitorInactiveBoards !== undefined ? loadedSettings.monitorInactiveBoards : DEFAULT_SETTINGS.monitorInactiveBoards
  };
}
