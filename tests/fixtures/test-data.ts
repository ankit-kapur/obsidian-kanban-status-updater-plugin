// Test data and fixtures for the selective board monitoring feature

export const TEST_BOARD_CONFIGS = {
  withProperty: {
    path: 'board-with-property.md',
    basename: 'board-with-property',
    frontmatter: {
      'kanban-sync': true,
      title: 'Test Board with Property'
    },
    shouldMonitor: true
  },
  
  withoutProperty: {
    path: 'board-without-property.md',
    basename: 'board-without-property',
    frontmatter: {
      title: 'Test Board without Property',
      author: 'Test User'
    },
    shouldMonitor: false
  },
  
  withFalseProperty: {
    path: 'board-with-false-property.md',
    basename: 'board-with-false-property',
    frontmatter: {
      'kanban-sync': false,
      title: 'Test Board with False Property'
    },
    shouldMonitor: false
  },
  
  withStringProperty: {
    path: 'board-with-string-property.md',
    basename: 'board-with-string-property',
    frontmatter: {
      'kanban-sync': 'true',
      title: 'Test Board with String Property'
    },
    shouldMonitor: false
  },

  withCustomPropertyName: {
    path: 'board-with-custom-property-name.md',
    basename: 'board-with-custom-property-name',
    frontmatter: {
      'kanban-sync': true,
      'kanban-sync-property-name': 'quarter',
      title: 'Planning Kanban'
    },
    shouldMonitor: true,
    customPropertyName: 'quarter'
  },

  withInvalidCustomPropertyName: {
    path: 'board-with-invalid-custom-property-name.md',
    basename: 'board-with-invalid-custom-property-name',
    frontmatter: {
      'kanban-sync': true,
      'kanban-sync-property-name': '',  // Empty string should fall back to default
      title: 'Board with Invalid Custom Property'
    },
    shouldMonitor: true,
    customPropertyName: null  // Should use default
  }
};

export const DEFAULT_SETTINGS = {
  statusPropertyName: 'status',
  showNotifications: false,
  debugMode: false,
  selectiveBoardMonitoring: false,
  boardPropertyName: 'kanban-sync',
  allowBoardSpecificPropertyName: false,
  linkedNoteUpdateMode: 'first',
  monitorInactiveBoards: false
};

export const SELECTIVE_MONITORING_SETTINGS = {
  ...DEFAULT_SETTINGS,
  selectiveBoardMonitoring: true
};

export const CUSTOM_PROPERTY_SETTINGS = {
  ...SELECTIVE_MONITORING_SETTINGS,
  boardPropertyName: 'custom-property'
};

// Mock DOM elements for testing
export const createMockKanbanBoard = () => {
  const board = document.createElement('div');
  board.className = 'kanban-plugin__board';
  return board;
};

export const createMockKanbanItem = (linkPath: string, columnName: string) => {
  const item = document.createElement('div');
  item.className = 'kanban-plugin__item';
  
  const title = document.createElement('div');
  title.className = 'kanban-plugin__item-title';
  
  const markdown = document.createElement('div');
  markdown.className = 'kanban-plugin__item-markdown';
  
  const link = document.createElement('a');
  link.className = 'internal-link';
  link.setAttribute('data-href', linkPath);
  link.textContent = linkPath;
  
  markdown.appendChild(link);
  title.appendChild(markdown);
  item.appendChild(title);
  
  // Create mock lane structure
  const lane = document.createElement('div');
  lane.className = 'kanban-plugin__lane';
  
  const laneHeader = document.createElement('div');
  laneHeader.className = 'kanban-plugin__lane-header-wrapper';
  
  const laneTitle = document.createElement('div');
  laneTitle.className = 'kanban-plugin__lane-title';
  laneTitle.textContent = columnName;
  
  laneHeader.appendChild(laneTitle);
  lane.appendChild(laneHeader);
  lane.appendChild(item);
  
  return { item, lane };
};
