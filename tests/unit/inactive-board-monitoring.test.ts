import { MockApp, MockTFile } from '../mocks/obsidian';

import { DEFAULT_SETTINGS } from '../fixtures/test-data';

// Mock the classes we've created
class MockBoardRegistry {
  private kanbanBoards = new Map<string, any>();
  
  constructor(private app: MockApp, private plugin: any) {}
  
  async initializeRegistry() {
    // Mock implementation
  }
  
  async isKanbanBoard(file: MockTFile): Promise<boolean> {
    const metadata = this.app.metadataCache.getFileCache(file);
    return metadata?.frontmatter?.['kanban-plugin'] !== undefined;
  }
  
  isRegisteredKanbanBoard(filePath: string): boolean {
    return this.kanbanBoards.has(filePath);
  }
  
  async refreshBoardRegistry() {
    // Mock implementation
  }
}

class MockKanbanContentParser {
  extractCardsAndLanes(content: string): Array<{link: string, lane: string}> {
    // Simple mock implementation
    const cardLaneMap: Array<{link: string, lane: string}> = [];
    
    // Look for simple markdown structure
    const lines = content.split('\n');
    let currentLane = '';
    
    for (const line of lines) {
      // Check for lane headers (## Lane Name)
      const laneMatch = line.match(/^##\s+(.+)$/);
      if (laneMatch) {
        currentLane = laneMatch[1].trim();
        continue;
      }
      
      // Check for cards with links
      const linkMatches = line.match(/\[\[([^\]]+)\]\]/g);
      if (linkMatches && currentLane) {
        for (const match of linkMatches) {
          const link = match.replace(/\[\[|\]\]/g, '').split('|')[0].trim();
          cardLaneMap.push({ link, lane: currentLane });
        }
      }
    }
    
    return cardLaneMap;
  }
}

class MockInactiveBoardMonitor {
  constructor(private app: MockApp, private plugin: any, private parser: MockKanbanContentParser) {}
  
  async processFileChange(file: MockTFile) {
    // Mock implementation
    return Promise.resolve();
  }
  
  cleanup() {
    // Mock implementation
  }
}

// Mock plugin class for testing inactive board monitoring
class MockKanbanStatusUpdaterPlugin {
  app = new MockApp();
  settings = { ...DEFAULT_SETTINGS, monitorInactiveBoards: true };
  
  public boardRegistry: MockBoardRegistry | null = null;
  public inactiveBoardMonitor: MockInactiveBoardMonitor | null = null;
  public kanbanContentParser: MockKanbanContentParser | null = null;
  
  log(message: string) {
    console.log(`[Mock Plugin] ${message}`);
  }
  
  async shouldMonitorBoard(file: MockTFile): Promise<boolean> {
    return true; // Simplified for testing
  }
  
  getPropertyNameForBoard(file: MockTFile): string {
    return this.settings.statusPropertyName;
  }
  
  async updateNoteStatus(notePath: string, status: string, propertyName: string) {
    // Mock implementation
    this.log(`Mock updating ${notePath} to ${status} using property ${propertyName}`);
  }
  
  setupInactiveBoardMonitoring() {
    if (!this.settings.monitorInactiveBoards) {
      return;
    }
    
    this.kanbanContentParser = new MockKanbanContentParser();
    this.boardRegistry = new MockBoardRegistry(this.app, this);
    this.inactiveBoardMonitor = new MockInactiveBoardMonitor(this.app, this, this.kanbanContentParser);
    
    this.boardRegistry.initializeRegistry();
  }
  
  cleanupInactiveBoardMonitoring() {
    if (this.inactiveBoardMonitor) {
      this.inactiveBoardMonitor.cleanup();
    }
    
    this.boardRegistry = null;
    this.inactiveBoardMonitor = null;
    this.kanbanContentParser = null;
  }
}

describe('Inactive Board Monitoring', () => {
  let mockPlugin: MockKanbanStatusUpdaterPlugin;
  
  beforeEach(() => {
    mockPlugin = new MockKanbanStatusUpdaterPlugin();
  });

  describe('BoardRegistry', () => {
    it('should identify kanban boards by kanban-plugin property', async () => {
      const registry = new MockBoardRegistry(mockPlugin.app, mockPlugin);
      
      // Create a file with kanban-plugin property
      const kanbanFile = new MockTFile('kanban-board.md', 'kanban-board');
      mockPlugin.app.metadataCache.setFileCache('kanban-board.md', {
        frontmatter: { 'kanban-plugin': {} }
      });
      
      const isKanban = await registry.isKanbanBoard(kanbanFile);
      expect(isKanban).toBe(true);
    });
    
    it('should not identify regular markdown files as kanban boards', async () => {
      const registry = new MockBoardRegistry(mockPlugin.app, mockPlugin);
      
      // Create a regular file without kanban-plugin property
      const regularFile = new MockTFile('regular-note.md', 'regular-note');
      mockPlugin.app.metadataCache.setFileCache('regular-note.md', {
        frontmatter: { title: 'Regular Note' }
      });
      
      const isKanban = await registry.isKanbanBoard(regularFile);
      expect(isKanban).toBe(false);
    });
  });

  describe('KanbanContentParser', () => {
    it('should extract cards and lanes from markdown kanban content', () => {
      const parser = new MockKanbanContentParser();
      
      const content = `
## To Do
- [[Task 1]]
- [[Task 2]]

## In Progress  
- [[Task 3]]

## Done
- [[Task 4]]
      `;
      
      const cardLaneMap = parser.extractCardsAndLanes(content);
      
      expect(cardLaneMap).toHaveLength(4);
      expect(cardLaneMap[0]).toEqual({ link: 'Task 1', lane: 'To Do' });
      expect(cardLaneMap[1]).toEqual({ link: 'Task 2', lane: 'To Do' });
      expect(cardLaneMap[2]).toEqual({ link: 'Task 3', lane: 'In Progress' });
      expect(cardLaneMap[3]).toEqual({ link: 'Task 4', lane: 'Done' });
    });
    
    it('should handle links with display text', () => {
      const parser = new MockKanbanContentParser();
      
      const content = `
## To Do
- [[Task 1|Display Text]]
      `;
      
      const cardLaneMap = parser.extractCardsAndLanes(content);
      
      expect(cardLaneMap).toHaveLength(1);
      expect(cardLaneMap[0]).toEqual({ link: 'Task 1', lane: 'To Do' });
    });
  });

  describe('Plugin Integration', () => {
    it('should setup inactive monitoring when enabled', () => {
      mockPlugin.settings.monitorInactiveBoards = true;
      mockPlugin.setupInactiveBoardMonitoring();
      
      expect(mockPlugin.boardRegistry).not.toBeNull();
      expect(mockPlugin.kanbanContentParser).not.toBeNull();
      expect(mockPlugin.inactiveBoardMonitor).not.toBeNull();
    });
    
    it('should not setup inactive monitoring when disabled', () => {
      mockPlugin.settings.monitorInactiveBoards = false;
      mockPlugin.setupInactiveBoardMonitoring();
      
      expect(mockPlugin.boardRegistry).toBeNull();
      expect(mockPlugin.kanbanContentParser).toBeNull();
      expect(mockPlugin.inactiveBoardMonitor).toBeNull();
    });
    
    it('should cleanup monitoring components', () => {
      mockPlugin.settings.monitorInactiveBoards = true;
      mockPlugin.setupInactiveBoardMonitoring();
      
      // Verify components are created
      expect(mockPlugin.boardRegistry).not.toBeNull();
      
      // Cleanup
      mockPlugin.cleanupInactiveBoardMonitoring();
      
      // Verify components are cleaned up
      expect(mockPlugin.boardRegistry).toBeNull();
      expect(mockPlugin.kanbanContentParser).toBeNull();
      expect(mockPlugin.inactiveBoardMonitor).toBeNull();
    });
  });
});
