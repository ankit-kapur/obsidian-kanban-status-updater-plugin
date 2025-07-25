import { DEFAULT_SETTINGS, SELECTIVE_MONITORING_SETTINGS, TEST_BOARD_CONFIGS } from '../fixtures/test-data';
import { MockApp, MockTFile, MockView, MockWorkspaceLeaf } from '../mocks/obsidian';

// Mock plugin class for integration testing
class MockKanbanStatusUpdaterPlugin {
  app = new MockApp();
  settings = DEFAULT_SETTINGS;
  
  private activeBoardFile: MockTFile | null = null;
  private boardEligibilityCache = new Map<string, boolean>();
  
  // Implement the methods we've built
  getCurrentBoardFile(): MockTFile | null {
    const activeLeaf = this.app.workspace.getLeaf(false);
    if (!activeLeaf) return null;
    
    const view = activeLeaf.view as any;
    return view && view.file ? view.file : null;
  }
  
  async shouldMonitorBoard(file: MockTFile): Promise<boolean> {
    if (!this.settings.selectiveBoardMonitoring) {
      return true;
    }
    
    const cacheKey = `${file.path}:${this.settings.boardPropertyName}`;
    if (this.boardEligibilityCache.has(cacheKey)) {
      return this.boardEligibilityCache.get(cacheKey)!;
    }
    
    const metadata = this.app.metadataCache.getFileCache(file);
    if (!metadata || !metadata.frontmatter) {
      this.boardEligibilityCache.set(cacheKey, false);
      return false;
    }
    
    const propertyValue = metadata.frontmatter[this.settings.boardPropertyName];
    const shouldMonitor = propertyValue === true;
    this.boardEligibilityCache.set(cacheKey, shouldMonitor);
    
    return shouldMonitor;
  }
  
  async processElement(element: HTMLElement): Promise<boolean> {
    // Simulate the eligibility check (only when selective monitoring is enabled)
    if (this.settings.selectiveBoardMonitoring) {
      if (this.activeBoardFile) {
        const shouldMonitor = await this.shouldMonitorBoard(this.activeBoardFile);
        if (!shouldMonitor) {
          return false; // Skipped
        }
      } else {
        return false; // No board file and selective monitoring enabled
      }
    }
    return true; // Processed
  }
  
  setActiveBoardFile(file: MockTFile | null) {
    this.activeBoardFile = file;
  }
  
  clearCache() {
    this.boardEligibilityCache.clear();
  }
}

describe('Integration Tests - Complete Selective Monitoring Workflow', () => {
  let mockPlugin: MockKanbanStatusUpdaterPlugin;
  
  beforeEach(() => {
    mockPlugin = new MockKanbanStatusUpdaterPlugin();
  });

  describe('End-to-End Workflow with Selective Monitoring Disabled', () => {
    beforeEach(() => {
      mockPlugin.settings = { ...DEFAULT_SETTINGS, selectiveBoardMonitoring: false };
    });

    it('should process all boards when selective monitoring is disabled', async () => {
      // Test with board that has property = true
      const boardWithProperty = new MockTFile('board-with-property.md', 'board-with-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withProperty.frontmatter
      });
      mockPlugin.setActiveBoardFile(boardWithProperty);

      const mockElement = document.createElement('div');
      const result1 = await mockPlugin.processElement(mockElement);
      expect(result1).toBe(true);

      // Test with board that has property = false
      const boardWithFalseProperty = new MockTFile('board-with-false-property.md', 'board-with-false-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-false-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withFalseProperty.frontmatter
      });
      mockPlugin.setActiveBoardFile(boardWithFalseProperty);

      const result2 = await mockPlugin.processElement(mockElement);
      expect(result2).toBe(true);

      // Test with board without property
      const boardWithoutProperty = new MockTFile('board-without-property.md', 'board-without-property');
      mockPlugin.app.metadataCache.setFileCache('board-without-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withoutProperty.frontmatter
      });
      mockPlugin.setActiveBoardFile(boardWithoutProperty);

      const result3 = await mockPlugin.processElement(mockElement);
      expect(result3).toBe(true);

      // Test with board that has NO frontmatter at all
      const boardWithNoFrontmatter = new MockTFile('board-no-frontmatter.md', 'board-no-frontmatter');
      // Don't set any metadata cache for this file
      mockPlugin.setActiveBoardFile(boardWithNoFrontmatter);

      const result4 = await mockPlugin.processElement(mockElement);
      expect(result4).toBe(true);
    });
  });

  describe('End-to-End Workflow with Selective Monitoring Enabled', () => {
    beforeEach(() => {
      mockPlugin.settings = { ...SELECTIVE_MONITORING_SETTINGS, selectiveBoardMonitoring: true };
    });

    it('should only process boards with property = true', async () => {
      const mockElement = document.createElement('div');
      
      // Test with board that has property = true (should process)
      const boardWithProperty = new MockTFile('board-with-property.md', 'board-with-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withProperty.frontmatter
      });
      mockPlugin.setActiveBoardFile(boardWithProperty);
      
      const result1 = await mockPlugin.processElement(mockElement);
      expect(result1).toBe(true);
      
      // Test with board that has property = false (should skip)
      const boardWithFalseProperty = new MockTFile('board-with-false-property.md', 'board-with-false-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-false-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withFalseProperty.frontmatter
      });
      mockPlugin.setActiveBoardFile(boardWithFalseProperty);
      
      const result2 = await mockPlugin.processElement(mockElement);
      expect(result2).toBe(false);
      
      // Test with board without property (should skip)
      const boardWithoutProperty = new MockTFile('board-without-property.md', 'board-without-property');
      mockPlugin.app.metadataCache.setFileCache('board-without-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withoutProperty.frontmatter
      });
      mockPlugin.setActiveBoardFile(boardWithoutProperty);
      
      const result3 = await mockPlugin.processElement(mockElement);
      expect(result3).toBe(false);
      
      // Test with board with string "true" (should skip)
      const boardWithStringProperty = new MockTFile('board-with-string-property.md', 'board-with-string-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-string-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withStringProperty.frontmatter
      });
      mockPlugin.setActiveBoardFile(boardWithStringProperty);
      
      const result4 = await mockPlugin.processElement(mockElement);
      expect(result4).toBe(false);
    });
  });

  describe('Caching Behavior', () => {
    beforeEach(() => {
      mockPlugin.settings = { ...SELECTIVE_MONITORING_SETTINGS, selectiveBoardMonitoring: true };
    });

    it('should cache eligibility results for performance', async () => {
      const boardWithProperty = new MockTFile('board-with-property.md', 'board-with-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withProperty.frontmatter
      });
      
      // First call should read from metadata
      const result1 = await mockPlugin.shouldMonitorBoard(boardWithProperty);
      expect(result1).toBe(true);
      
      // Second call should use cache (we can't directly test this, but the behavior should be the same)
      const result2 = await mockPlugin.shouldMonitorBoard(boardWithProperty);
      expect(result2).toBe(true);
    });

    it('should handle cache clearing correctly', async () => {
      const boardWithProperty = new MockTFile('board-with-property.md', 'board-with-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-property.md', {
        frontmatter: TEST_BOARD_CONFIGS.withProperty.frontmatter
      });
      
      // Cache the result
      const result1 = await mockPlugin.shouldMonitorBoard(boardWithProperty);
      expect(result1).toBe(true);
      
      // Clear cache
      mockPlugin.clearCache();
      
      // Should still work after cache clear
      const result2 = await mockPlugin.shouldMonitorBoard(boardWithProperty);
      expect(result2).toBe(true);
    });
  });

  describe('Custom Property Name', () => {
    beforeEach(() => {
      mockPlugin.settings = {
        ...SELECTIVE_MONITORING_SETTINGS,
        selectiveBoardMonitoring: true,
        boardPropertyName: 'custom-property'
      };
    });

    it('should use custom property name for eligibility checking', async () => {
      const boardWithCustomProperty = new MockTFile('board-with-custom-property.md', 'board-with-custom-property');
      mockPlugin.app.metadataCache.setFileCache('board-with-custom-property.md', {
        frontmatter: {
          'custom-property': true,
          'kanban-sync': false, // This should be ignored
          title: 'Board with Custom Property'
        }
      });
      
      const result = await mockPlugin.shouldMonitorBoard(boardWithCustomProperty);
      expect(result).toBe(true);
    });
  });
});
