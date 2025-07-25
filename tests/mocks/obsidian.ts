// Mock implementations for Obsidian APIs

export class MockTFile {
  constructor(public path: string, public basename: string) {}
}

export class MockMetadataCache {
  private fileCache = new Map<string, any>();
  
  getFirstLinkpathDest(linkpath: string, sourcePath: string): MockTFile | null {
    // Mock implementation - return a file if it exists in our mock data
    if (linkpath === 'test-note') {
      return new MockTFile('test-note.md', 'test-note');
    }
    return null;
  }
  
  getFileCache(file: MockTFile): any {
    return this.fileCache.get(file.path) || null;
  }
  
  setFileCache(path: string, cache: any) {
    this.fileCache.set(path, cache);
  }
}

export class MockFileManager {
  async processFrontMatter(file: MockTFile, fn: (frontmatter: any) => void): Promise<void> {
    // Mock implementation - just call the function with empty frontmatter
    const frontmatter = {};
    fn(frontmatter);
  }
}

export class MockWorkspace {
  private activeLeaf: MockWorkspaceLeaf | null = null;
  private eventHandlers = new Map<string, Function[]>();
  
  getLeaf(newLeaf: boolean): MockWorkspaceLeaf | null {
    return this.activeLeaf;
  }
  
  setActiveLeaf(leaf: MockWorkspaceLeaf) {
    this.activeLeaf = leaf;
  }
  
  on(eventName: string, handler: Function) {
    if (!this.eventHandlers.has(eventName)) {
      this.eventHandlers.set(eventName, []);
    }
    this.eventHandlers.get(eventName)!.push(handler);
    return { unload: () => {} }; // Mock event ref
  }
  
  onLayoutReady(callback: Function) {
    // Mock - call immediately
    callback();
  }
  
  trigger(eventName: string, ...args: any[]) {
    const handlers = this.eventHandlers.get(eventName) || [];
    handlers.forEach(handler => handler(...args));
  }
}

export class MockWorkspaceLeaf {
  constructor(public view: MockView) {}
  containerEl?: HTMLElement;
}

export class MockView {
  constructor(public file?: MockTFile) {}
  contentEl?: HTMLElement;
}

export class MockApp {
  metadataCache = new MockMetadataCache();
  fileManager = new MockFileManager();
  workspace = new MockWorkspace();
}

export class MockPlugin {
  app = new MockApp();
  settings: any = {};
  
  async loadData(): Promise<any> {
    return this.settings;
  }
  
  async saveData(data: any): Promise<void> {
    this.settings = data;
  }
  
  registerDomEvent(element: Document | HTMLElement, type: string, listener: EventListener) {
    // Mock implementation
  }
  
  registerEvent(eventRef: any) {
    // Mock implementation
  }
  
  addSettingTab(settingTab: any) {
    // Mock implementation
  }
}

export class MockNotice {
  constructor(public message: string, public timeout?: number) {}
}

// Export the mocks as the main Obsidian module exports
export const App = MockApp;
export const Plugin = MockPlugin;
export const Notice = MockNotice;
export const PluginSettingTab = class MockPluginSettingTab {};
export const Setting = class MockSetting {};
export const WorkspaceLeaf = MockWorkspaceLeaf;
export const View = MockView;

// Mock functions
export const parseYaml = (yaml: string) => ({ parsed: yaml });
export const stringifyYaml = (obj: any) => JSON.stringify(obj);
