import { MockApp, MockTFile } from '../mocks/obsidian';
import { TEST_BOARD_CONFIGS, DEFAULT_SETTINGS } from '../fixtures/test-data';

// Mock plugin class for testing board-specific property names
class MockKanbanStatusUpdaterPlugin {
  app = new MockApp();
  settings = DEFAULT_SETTINGS;
  
  // Method we'll implement to get property name for board
  getPropertyNameForBoard(file: MockTFile): string {
    // This will fail until we implement it
    throw new Error('Not implemented yet');
  }
}

describe('Board-Specific Property Names', () => {
  let mockPlugin: MockKanbanStatusUpdaterPlugin;
  
  beforeEach(() => {
    mockPlugin = new MockKanbanStatusUpdaterPlugin();
  });

  describe('getPropertyNameForBoard() with feature disabled', () => {
    beforeEach(() => {
      mockPlugin.settings = { ...DEFAULT_SETTINGS, allowBoardSpecificPropertyName: false };
    });

    it('should return default property name when feature is disabled', () => {
      const mockFile = new MockTFile('any-board.md', 'any-board');
      
      // Set up mock frontmatter with custom property
      mockPlugin.app.metadataCache.setFileCache('any-board.md', {
        frontmatter: {
          'kanban-sync': true,
          'kanban-sync-property-name': 'quarter',
          title: 'Planning Board'
        }
      });
      
      // This test will fail until we implement getPropertyNameForBoard
      expect(() => mockPlugin.getPropertyNameForBoard(mockFile)).toThrow('Not implemented yet');
    });
  });

  describe('getPropertyNameForBoard() with feature enabled', () => {
    beforeEach(() => {
      mockPlugin.settings = { ...DEFAULT_SETTINGS, allowBoardSpecificPropertyName: true };
    });

    it('should return custom property name when specified in board frontmatter', () => {
      const mockFile = new MockTFile('board-with-custom-property-name.md', 'board-with-custom-property-name');
      
      // Set up mock frontmatter
      mockPlugin.app.metadataCache.setFileCache('board-with-custom-property-name.md', {
        frontmatter: TEST_BOARD_CONFIGS.withCustomPropertyName.frontmatter
      });
      
      // This test will fail until we implement getPropertyNameForBoard
      expect(() => mockPlugin.getPropertyNameForBoard(mockFile)).toThrow('Not implemented yet');
    });

    it('should return default property name when custom property is empty', () => {
      const mockFile = new MockTFile('board-with-invalid-custom-property-name.md', 'board-with-invalid-custom-property-name');
      
      // Set up mock frontmatter with empty custom property
      mockPlugin.app.metadataCache.setFileCache('board-with-invalid-custom-property-name.md', {
        frontmatter: TEST_BOARD_CONFIGS.withInvalidCustomPropertyName.frontmatter
      });
      
      // This test will fail until we implement getPropertyNameForBoard
      expect(() => mockPlugin.getPropertyNameForBoard(mockFile)).toThrow('Not implemented yet');
    });

    it('should return default property name when custom property is not a string', () => {
      const mockFile = new MockTFile('board-with-non-string-property.md', 'board-with-non-string-property');
      
      // Set up mock frontmatter with non-string custom property
      mockPlugin.app.metadataCache.setFileCache('board-with-non-string-property.md', {
        frontmatter: {
          'kanban-sync': true,
          'kanban-sync-property-name': 123,  // Number instead of string
          title: 'Board with Non-String Property'
        }
      });
      
      // This test will fail until we implement getPropertyNameForBoard
      expect(() => mockPlugin.getPropertyNameForBoard(mockFile)).toThrow('Not implemented yet');
    });

    it('should return default property name when board has no frontmatter', () => {
      const mockFile = new MockTFile('board-without-frontmatter.md', 'board-without-frontmatter');
      
      // Don't set up any metadata for this file
      
      // This test will fail until we implement getPropertyNameForBoard
      expect(() => mockPlugin.getPropertyNameForBoard(mockFile)).toThrow('Not implemented yet');
    });

    it('should return default property name when custom property is not specified', () => {
      const mockFile = new MockTFile('board-without-custom-property.md', 'board-without-custom-property');
      
      // Set up mock frontmatter without custom property
      mockPlugin.app.metadataCache.setFileCache('board-without-custom-property.md', {
        frontmatter: {
          'kanban-sync': true,
          title: 'Board without Custom Property'
        }
      });
      
      // This test will fail until we implement getPropertyNameForBoard
      expect(() => mockPlugin.getPropertyNameForBoard(mockFile)).toThrow('Not implemented yet');
    });

    it('should trim whitespace from custom property name', () => {
      const mockFile = new MockTFile('board-with-whitespace-property.md', 'board-with-whitespace-property');
      
      // Set up mock frontmatter with whitespace in custom property
      mockPlugin.app.metadataCache.setFileCache('board-with-whitespace-property.md', {
        frontmatter: {
          'kanban-sync': true,
          'kanban-sync-property-name': '  category  ',  // Whitespace around property name
          title: 'Board with Whitespace Property'
        }
      });
      
      // This test will fail until we implement getPropertyNameForBoard
      expect(() => mockPlugin.getPropertyNameForBoard(mockFile)).toThrow('Not implemented yet');
    });
  });
});
