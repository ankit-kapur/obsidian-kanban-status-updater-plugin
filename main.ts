import {
  App,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  View,
  WorkspaceLeaf,
  parseYaml,
  stringifyYaml
} from 'obsidian';

// Extended interfaces for Obsidian internal properties
interface ExtendedWorkspaceLeaf extends WorkspaceLeaf {
  containerEl?: HTMLElement;
  view: ExtendedView;
}

interface ExtendedView extends View {
  contentEl?: HTMLElement;
}

interface KanbanStatusUpdaterSettings {
  statusPropertyName: string;
  showNotifications: boolean;
  debugMode: boolean;
  selectiveBoardMonitoring: boolean;
  boardPropertyName: string;
  allowBoardSpecificPropertyName: boolean;
  linkedNoteUpdateMode: 'first' | 'all';
}

const DEFAULT_SETTINGS: KanbanStatusUpdaterSettings = {
  statusPropertyName: 'status',
  showNotifications: false,
  debugMode: false,  // Default to false for better performance
  selectiveBoardMonitoring: false,  // Default to false for backward compatibility
  boardPropertyName: 'kanban-sync',  // Default property name to check
  allowBoardSpecificPropertyName: false,  // Default to false for backward compatibility
  linkedNoteUpdateMode: 'first'  // Default to first note for backward compatibility
}

export default class KanbanStatusUpdaterPlugin extends Plugin {
  settings: KanbanStatusUpdaterSettings;
  
  // Track active observers to disconnect them when not needed
  private currentObserver: MutationObserver | null = null;
  private isProcessing = false;
  private activeKanbanBoard: HTMLElement | null = null;
  private activeBoardFile: any | null = null;  // TFile from Obsidian API
  private boardEligibilityCache = new Map<string, boolean>();  // Cache for board eligibility
  
  async onload() {
      console.log('Loading Kanban Status Updater plugin');
      
      // Load settings
      await this.loadSettings();
      
      // Display startup notification
      if (this.settings.showNotifications) {
          new Notice('Kanban Status Updater activated');
      }
      this.log('Plugin loaded');
      
      // Register DOM event listener for drag events - but only process if active leaf is Kanban
      this.registerDomEvent(document, 'dragend', this.onDragEnd.bind(this));
      this.log('Registered drag event listener');
      
      // Watch for active leaf changes to only observe the current Kanban board
      this.registerEvent(
          this.app.workspace.on('active-leaf-change', this.onActiveLeafChange.bind(this))
      );

      // Watch for metadata changes to refresh board-specific settings
      this.registerEvent(
          this.app.metadataCache.on('changed', this.onMetadataChanged.bind(this))
      );

      // Initial check for active Kanban board
      this.app.workspace.onLayoutReady(() => {
          this.checkForActiveKanbanBoard();
      });
      
      // Add settings tab
      this.addSettingTab(new KanbanStatusUpdaterSettingTab(this.app, this));
  }
  
  onunload() {
      // Disconnect any active observers to prevent memory leaks
      this.disconnectObservers();
      this.log('Plugin unloaded');
  }
  
  async loadSettings() {
      this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  
  async saveSettings() {
      await this.saveData(this.settings);
      // Clear eligibility cache when settings change
      this.boardEligibilityCache.clear();
      this.log('Cleared board eligibility cache due to settings change');

      // Refresh board metadata to pick up any changes immediately
      this.refreshBoardMetadata();
  }
  
  // Log helper with debug mode check
  log(message: string) {
      if (this.settings.debugMode) {
          console.log(`[KSU] ${message}`);
      }
  }
  
  // Clean up observers when switching away from a Kanban board
  disconnectObservers() {
      if (this.currentObserver) {
          this.log('Disconnecting observer for performance');
          this.currentObserver.disconnect();
          this.currentObserver = null;
      }
      this.activeKanbanBoard = null;
      this.activeBoardFile = null;
      // Clear cache when switching boards for fresh eligibility checks
      this.boardEligibilityCache.clear();
  }

  // Force refresh of board metadata and caches
  refreshBoardMetadata() {
      this.log('Refreshing board metadata and clearing caches');

      // Clear eligibility cache
      this.boardEligibilityCache.clear();

      // If we have an active board file, refresh its metadata
      if (this.activeBoardFile) {
          // The metadata cache will be automatically updated when files change
          this.log(`Refreshed metadata for active board: ${this.activeBoardFile.path}`);
      }

      // Re-detect the current board to ensure we have the latest file reference
      this.checkForActiveKanbanBoard();
  }

  // Handle metadata cache changes
  onMetadataChanged(file: any) {
      // Only care about changes to the active board file
      if (this.activeBoardFile && file.path === this.activeBoardFile.path) {
          this.log(`Metadata changed for active board: ${file.path}`);

          // Clear caches related to this board
          this.boardEligibilityCache.clear();

          // If board-specific property names are enabled, log the change
          if (this.settings.allowBoardSpecificPropertyName) {
              const newPropertyName = this.getPropertyNameForBoard(file);
              this.log(`Board property name updated to: ${newPropertyName}`);

              // Show notification if enabled and in debug mode
              if (this.settings.showNotifications && this.settings.debugMode) {
                  new Notice(`Board property updated: now using "${newPropertyName}"`, 3000);
              }
          }
      }
  }

  // Get the file associated with the current active Kanban board
  getCurrentBoardFile(): any | null {
      const activeLeaf = this.app.workspace.getLeaf(false);
      if (!activeLeaf) {
          this.log('No active leaf found');
          return null;
      }

      // Check if the view has a file property (typical for file-based views)
      const view = activeLeaf.view as any;
      if (view && view.file) {
          this.log(`Found board file: ${view.file.path}`);
          return view.file;
      }

      this.log('Active view does not have an associated file');
      return null;
  }

  // Get the property name to update for a specific board
  getPropertyNameForBoard(file: any): string {
      // If board-specific property names are disabled, use default
      if (!this.settings.allowBoardSpecificPropertyName) {
          this.log(`Board-specific property names disabled - using default: ${this.settings.statusPropertyName}`);
          return this.settings.statusPropertyName;
      }

      try {
          // Get the file's metadata
          const metadata = this.app.metadataCache.getFileCache(file);

          if (!metadata || !metadata.frontmatter) {
              this.log(`No frontmatter found for ${file.path} - using default property: ${this.settings.statusPropertyName}`);
              return this.settings.statusPropertyName;
          }

          // Check if the board specifies a custom property name
          const customPropertyName = metadata.frontmatter['kanban-sync-property-name'];

          if (customPropertyName && typeof customPropertyName === 'string' && customPropertyName.trim()) {
              this.log(`Board ${file.path} specifies custom property: ${customPropertyName}`);
              return customPropertyName.trim();
          } else {
              this.log(`Board ${file.path} has no custom property specified - using default: ${this.settings.statusPropertyName}`);
              return this.settings.statusPropertyName;
          }
      } catch (error) {
          this.log(`Error getting property name for ${file.path}: ${error.message} - using default: ${this.settings.statusPropertyName}`);
          return this.settings.statusPropertyName;
      }
  }

  // Check if a board should be monitored based on settings and frontmatter
  async shouldMonitorBoard(file: any): Promise<boolean> {
      // If selective monitoring is disabled, monitor all boards
      if (!this.settings.selectiveBoardMonitoring) {
          this.log('Selective monitoring disabled - monitoring all boards');
          return true;
      }

      // Check cache first
      const cacheKey = `${file.path}:${this.settings.boardPropertyName}`;
      if (this.boardEligibilityCache.has(cacheKey)) {
          const cachedResult = this.boardEligibilityCache.get(cacheKey)!;
          this.log(`Using cached eligibility for ${file.path}: ${cachedResult}`);
          return cachedResult;
      }

      try {
          // Get the file's metadata
          const metadata = this.app.metadataCache.getFileCache(file);

          if (!metadata || !metadata.frontmatter) {
              this.log(`No frontmatter found for ${file.path} - skipping board`);
              this.boardEligibilityCache.set(cacheKey, false);
              return false;
          }

          // Check if the specified property exists and is boolean true
          const propertyValue = metadata.frontmatter[this.settings.boardPropertyName];
          const shouldMonitor = propertyValue === true;

          this.log(`Board ${file.path}: ${this.settings.boardPropertyName} = ${propertyValue} (${typeof propertyValue}) -> ${shouldMonitor ? 'MONITOR' : 'SKIP'}`);

          // Cache the result
          this.boardEligibilityCache.set(cacheKey, shouldMonitor);

          return shouldMonitor;
      } catch (error) {
          this.log(`Error checking board eligibility for ${file.path}: ${error.message}`);
          // On error, default to not monitoring to be safe
          this.boardEligibilityCache.set(cacheKey, false);
          return false;
      }
  }
  
  // Check if the active leaf is a Kanban board
  onActiveLeafChange(leaf: WorkspaceLeaf) {
      this.checkForActiveKanbanBoard();
  }
  
  checkForActiveKanbanBoard() {
    // First disconnect any existing observers
    this.disconnectObservers();
    
    // Get the active leaf using the non-deprecated API
    const activeLeaf = this.app.workspace.getLeaf(false);
    if (!activeLeaf) return;
    
    try {
        // Find the content element safely
        let contentEl: HTMLElement | null = null;
        
        // Use type assertions to avoid TypeScript errors
        if (activeLeaf.view) {
            // Try to access the contentEl property using type assertion
            contentEl = (activeLeaf as ExtendedWorkspaceLeaf).view.contentEl || null;
        }
        
        // If that didn't work, try another approach
        if (!contentEl) {
            // Try to get the Kanban board directly from the DOM
            // Leaf containers have 'view-content' elements that contain the actual view
            const viewContent = (activeLeaf as ExtendedWorkspaceLeaf).containerEl?.querySelector('.view-content');
            if (viewContent) {
                contentEl = viewContent as HTMLElement;
            } else {
                // Last resort - look for Kanban boards anywhere in the workspace
                contentEl = document.querySelector('.workspace-leaf.mod-active .view-content');
            }
        }
        
        if (!contentEl) {
            this.log('Could not access content element for active leaf');
            return;
        }
        
        // Check if this is a Kanban board
        const kanbanBoard = contentEl.querySelector('.kanban-plugin__board');
        if (kanbanBoard) {
            this.log('Found active Kanban board, setting up observer');

            // Store reference to active board
            this.activeKanbanBoard = kanbanBoard as HTMLElement;

            // Also capture the board file
            this.activeBoardFile = this.getCurrentBoardFile();
            if (this.activeBoardFile) {
                this.log(`Active board file: ${this.activeBoardFile.path}`);

                // Check eligibility and show status if selective monitoring is enabled
                if (this.settings.selectiveBoardMonitoring) {
                    this.shouldMonitorBoard(this.activeBoardFile).then(shouldMonitor => {
                        if (this.settings.showNotifications && this.settings.debugMode) {
                            const status = shouldMonitor ? 'will be monitored' : 'will be skipped';
                            new Notice(`Board "${this.activeBoardFile.basename}" ${status} (selective monitoring)`, 3000);
                        }
                    });
                }
            }

            // Set up observer only for this board
            this.setupObserverForBoard(kanbanBoard as HTMLElement);
        } else {
            this.log('Active leaf is not a Kanban board');
        }
    } catch (error) {
        this.log(`Error detecting Kanban board: ${error.message}`);
    }
  }
  
  setupObserverForBoard(boardElement: HTMLElement) {
      // Create a new observer for this specific board
      this.currentObserver = new MutationObserver((mutations) => {
          if (this.isProcessing) return;
          
          // Simple debounce to prevent rapid-fire processing
          this.isProcessing = true;
          setTimeout(() => {
              this.handleMutations(mutations);
              this.isProcessing = false;
          }, 300);
      });
      
      // Observe only this board with minimal options needed
      this.currentObserver.observe(boardElement, {
          childList: true,
          subtree: true,
          attributes: false // Don't need attribute changes for performance
      });
      
      this.log('Observer set up for active Kanban board');
  }
  
  handleMutations(mutations: MutationRecord[]) {
    if (!this.activeKanbanBoard) return;
    
    try {
        const max_mutations = 10;
        // Only process a sample of mutations for performance
        const mutationsToProcess = mutations.length > max_mutations ? 
            mutations.slice(0, max_mutations) : mutations;
            
        this.log(`Got ${mutationsToProcess.length} mutations of ${mutations.length}`);
        
        // Look for Kanban items in mutation
        let i = 0;
        for (const mutation of mutationsToProcess) {
            this.log(`Mutation #${++i} - Type: ${mutation.type}`);
            if (mutation.type === 'childList') {
                // Check added nodes for Kanban items
                for (const node of Array.from(mutation.addedNodes)) {
                    try {
                        // Check if node is any kind of Element (HTML or SVG)
                        if (node instanceof Element) {
                            this.log(`Processing Element of type: ${node.tagName}`);
                            
                            // Handle the node according to its type
                            if (node instanceof HTMLElement || node instanceof HTMLDivElement) {
                                // Direct processing for HTML elements
                                this.log(`Found HTML element of type ${node.className}`);
                                this.processElement(node);
                            } else if (node instanceof SVGElement) {
                                // For SVG elements, look for parent HTML element
                                const parentElement = node.closest('.kanban-plugin__item');
                                if (parentElement) {
                                    this.log('Found Kanban item parent of SVG element');
                                    this.processElement(parentElement as HTMLElement);
                                } else {
                                    // Look for any kanban items in the document that might have changed
                                    // This is for cases where the SVG update is related to a card movement
                                    const items = this.activeKanbanBoard.querySelectorAll('.kanban-plugin__item');
                                    if (items.length > 0) {
                                        // Process only the most recently modified item
                                        const recentItems = Array.from(items).slice(-1);
                                        for (const item of recentItems) {
                                            this.log('Processing recent item after SVG change');
                                            this.processElement(item as HTMLElement);
                                        }
                                    }
                                }
                            }
                        } else if (node.nodeType === Node.TEXT_NODE) {
                            // For text nodes, check the parent element
                            const parentElement = node.parentElement;
                            if (parentElement && (
                                parentElement.classList.contains('kanban-plugin__item-title') ||
                                parentElement.closest('.kanban-plugin__item')
                            )) {
                                this.log('Found text change in Kanban item');
                                const itemElement = parentElement.closest('.kanban-plugin__item');
                                if (itemElement) {
                                    this.processElement(itemElement as HTMLElement);
                                }
                            }
                        } else {
                            this.log(`Skipping node type: ${node.nodeType}`);
                        }
                    } catch (nodeError) {
                        this.log(`Error processing node: ${nodeError.message}`);
                        // Continue with next node even if this one fails
                    }
                }
            } else {
                this.log('Ignoring mutation type: ' + mutation.type);
            }
        }
    } catch (error) {
        this.log(`Error in handleMutations: ${error.message}`);
    }
  }
  
  onDragEnd(event: DragEvent) {
      // Only process if we have an active Kanban board
      if (!this.activeKanbanBoard || this.isProcessing) {
        this.log('Drag end detected but no active Kanban board or already processing');
        this.log('activeKanbanBoard: ' + (this.activeKanbanBoard ? 'Yes' : 'No'));
        this.log('isProcessing: ' + (this.isProcessing ? 'Yes' : 'No'));
        return;
      }
      
      try {
          this.log('Drag end detected');
          
          // Set processing flag to prevent multiple processing
          this.isProcessing = true;
          
          const target = event.target as HTMLElement;
          if (!target) return;
          
          this.processElement(target);
      } catch (error) {
          this.log(`Error in onDragEnd: ${error.message}`);
      } finally {
          // Reset processing flag after a delay to debounce
          setTimeout(() => {
              this.isProcessing = false;
          }, 300);
      }
  }
  
  async processElement(element: HTMLElement) {
      try {
          // Only process if inside our active Kanban board
          if (!this.activeKanbanBoard || !element.closest('.kanban-plugin__board')) {
              this.log('Element NOT in active Kanban board. Skipping.');
              return;
          }

          // Check if this board should be monitored (only when selective monitoring is enabled)
          if (this.settings.selectiveBoardMonitoring) {
              if (this.activeBoardFile) {
                  const shouldMonitor = await this.shouldMonitorBoard(this.activeBoardFile);
                  if (!shouldMonitor) {
                      this.log(`Board ${this.activeBoardFile.path} is not eligible for monitoring. Skipping.`);

                      // Show notification if enabled and in debug mode
                      if (this.settings.showNotifications && this.settings.debugMode) {
                          new Notice(`Kanban board "${this.activeBoardFile.basename}" skipped (selective monitoring)`, 2000);
                      }
                      return;
                  } else {
                      this.log(`Board ${this.activeBoardFile.path} is eligible for monitoring. Processing.`);
                  }
              } else {
                  this.log('Warning: Selective monitoring enabled but no board file detected - skipping');
                  return;
              }
          } else {
              this.log('Selective monitoring disabled - processing all boards');
          }
          
          // Use different strategies to find the Kanban item
          this.log("👀 Looking for Kanban item element");
          
          // Check if element is a Kanban item or contains one
          const kanbanItem = element.classList.contains('kanban-plugin__item') 
              ? element
              : element.querySelector('.kanban-plugin__item');
              
          if (kanbanItem) {
              this.log(`✅ Found Kanban item: ${kanbanItem}`);
              this.log('classList of kanbanItem: ' + kanbanItem.classList);
              this.processKanbanItem(kanbanItem as HTMLElement);
              return;
          }
          this.log('Not a Kanban item, checking for parent');
          
          // If element is inside a Kanban item, find the parent
          const parentItem = element.closest('.kanban-plugin__item') as HTMLElement;
          this.log(`Parent item: ${parentItem ? parentItem : 'Not found'}`);
          if (parentItem) {
              this.processKanbanItem(parentItem);
              return;
          }
      } catch (error) {
          this.log(`Error in processElement: ${error.message}`);
      }
  }
  
  // Extract linked notes from a Kanban item based on update mode setting
  extractLinkedNotes(itemElement: HTMLElement): string[] {
      const linkedNotes: string[] = [];

      if (this.settings.linkedNoteUpdateMode === 'first') {
          // Original behavior - find only the first internal link
          const internalLink = itemElement.querySelector('.kanban-plugin__item-title .kanban-plugin__item-markdown a.internal-link');
          if (internalLink) {
              const linkPath = internalLink.getAttribute('data-href') || internalLink.getAttribute('href');
              if (linkPath) {
                  linkedNotes.push(linkPath);
                  this.log(`Found first internal link: ${linkPath}`);
              }
          }
      } else {
          // New behavior - find all internal links in the card
          const internalLinks = itemElement.querySelectorAll('.kanban-plugin__item-title .kanban-plugin__item-markdown a.internal-link');
          internalLinks.forEach((link, index) => {
              const linkPath = link.getAttribute('data-href') || link.getAttribute('href');
              if (linkPath) {
                  linkedNotes.push(linkPath);
                  this.log(`Found internal link ${index + 1}: ${linkPath}`);
              }
          });
      }

      return linkedNotes;
  }

  processKanbanItem(itemElement: HTMLElement) { // itemElement will be of class `kanban-plugin__item`
      try {
          // Extract linked notes based on the update mode setting
          const linkedNotes = this.extractLinkedNotes(itemElement);

          if (linkedNotes.length === 0) {
              this.log('🚫 No internal links found in item');
              return;
          }

          this.log(`Found ${linkedNotes.length} internal link(s) in ${this.settings.linkedNoteUpdateMode} mode`);

          // Find the lane (column) this item is in
          const lane = itemElement.closest('.kanban-plugin__lane');
          if (!lane) {
            this.log('🚫 No lane found for item');
            return;
          }

          // Get column name from the lane header
          const laneHeader = lane.querySelector('.kanban-plugin__lane-header-wrapper .kanban-plugin__lane-title');
          if (!laneHeader) {
            this.log('🚫 No laneHeader found for item');
            return;
          }

          const columnName = laneHeader.textContent.trim();
          this.log(`✅ Got lane name: ${columnName}`);

          // Get the property name to update for this board
          const propertyName = this.getPropertyNameForBoard(this.activeBoardFile);

          // Update all linked notes
          for (const linkPath of linkedNotes) {
              this.log(`Processing card with link to "${linkPath}" in column "${columnName}"`);
              this.updateNoteStatus(linkPath, columnName, propertyName);
          }

      } catch (error) {
          this.log(`Error in processKanbanItem: ${error.message}`);
      }
  }
  
  async updateNoteStatus(notePath: string, status: string, propertyName: string = this.settings.statusPropertyName) {
      try {
          // Find the linked file
          const file = this.app.metadataCache.getFirstLinkpathDest(notePath, '');

          if (!file) {
              if (this.settings.showNotifications) {
                  new Notice(`⚠️ Note "${notePath}" not found`, 3000);
              }
              return;
          }

          // Get current status if it exists
          const metadata = this.app.metadataCache.getFileCache(file);
          let oldStatus = null;

          if (metadata?.frontmatter && metadata.frontmatter[propertyName]) {
              oldStatus = metadata.frontmatter[propertyName];
          }

          // Only update if status has changed
          if (oldStatus !== status) {
              // Use the processFrontMatter API to update the frontmatter
              await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
                  // Set the status property (will create it if it doesn't exist)
                  frontmatter[propertyName] = status;
              });

              // Show notification if enabled
              if (this.settings.showNotifications) {
                  if (oldStatus) {
                      new Notice(`Updated ${propertyName}: "${oldStatus}" → "${status}" for ${file.basename}`, 3000);
                  } else {
                      new Notice(`Set ${propertyName}: "${status}" for ${file.basename}`, 3000);
                  }
              }

              this.log(`Updated ${propertyName} for ${file.basename} to "${status}"`);
          } else {
              this.log(`${propertyName} already set to "${status}" for ${file.basename}, skipping update`);
          }
      } catch (error) {
          this.log(`Error updating note ${propertyName}: ${error.message}`);
          if (this.settings.showNotifications) {
              new Notice(`⚠️ Error updating ${propertyName}: ${error.message}`, 3000);
          }
      }
  }
  
  // Method for the test button to use
  runTest() {
      this.log('Running test...');
      
      // Make sure we're using the current active board
      this.checkForActiveKanbanBoard();
      
      if (!this.activeKanbanBoard) {
          new Notice('⚠️ No active Kanban board found - open a Kanban board first', 5000);
          return;
      }
      
      // Find items in the active board
      const items = this.activeKanbanBoard.querySelectorAll('.kanban-plugin__item');
      const count = items.length;
      
      new Notice(`Found ${count} cards in active Kanban board`, 3000);
      
      if (count > 0) {
          // Process the first item with a link
          for (let i = 0; i < count; i++) {
              const item = items[i] as HTMLElement;
              if (item.querySelector('a.internal-link')) {
                  new Notice(`Testing with card: "${item.textContent.substring(0, 20)}..."`, 3000);
                  this.processKanbanItem(item);
                  break;
              }
          }
      }
  }
}

class KanbanStatusUpdaterSettingTab extends PluginSettingTab {
  plugin: KanbanStatusUpdaterPlugin;
  private boardPropertyNameSetting: Setting;

  constructor(app: App, plugin: KanbanStatusUpdaterPlugin) {
      super(app, plugin);
      this.plugin = plugin;
  }

  private updateBoardPropertyNameState(selectiveMonitoringEnabled: boolean) {
      if (this.boardPropertyNameSetting) {
          // Enable/disable the setting based on selective monitoring state
          this.boardPropertyNameSetting.setDisabled(!selectiveMonitoringEnabled);

          // Update the description to reflect the current state
          const desc = selectiveMonitoringEnabled
              ? 'The frontmatter property name to check in board files'
              : 'The frontmatter property name to check in board files (disabled - selective monitoring is off)';
          this.boardPropertyNameSetting.setDesc(desc);
      }
  }
  
  display(): void {
      const {containerEl} = this;
      
      containerEl.empty();
      
      new Setting(containerEl)
          .setName('Status property name')
          .setDesc('The name of the property to update when a card is moved')
          .addText(text => text
              .setPlaceholder('status')
              .setValue(this.plugin.settings.statusPropertyName)
              .onChange(async (value) => {
                  this.plugin.settings.statusPropertyName = value;
                  await this.plugin.saveSettings();
              }));
      
      new Setting(containerEl)
          .setName('Show notifications')
          .setDesc('Show a notification when a status is updated')
          .addToggle(toggle => toggle
              .setValue(this.plugin.settings.showNotifications)
              .onChange(async (value) => {
                  this.plugin.settings.showNotifications = value;
                  await this.plugin.saveSettings();
              }));
      
      new Setting(containerEl)
          .setName('Debug mode')
          .setDesc('Enable detailed logging (reduces performance)')
          .addToggle(toggle => toggle
              .setValue(this.plugin.settings.debugMode)
              .onChange(async (value) => {
                  this.plugin.settings.debugMode = value;
                  await this.plugin.saveSettings();
                  
                  if (value) {
                      new Notice('Debug mode enabled - check console for logs', 3000);
                  } else {
                      new Notice('Debug mode disabled', 3000);
                  }
              }));
      
      new Setting(containerEl)
          .setName('Selective board monitoring')
          .setDesc('Only monitor boards with a specific property set to true. When disabled, all boards are monitored.')
          .addToggle(toggle => toggle
              .setValue(this.plugin.settings.selectiveBoardMonitoring)
              .onChange(async (value) => {
                  this.plugin.settings.selectiveBoardMonitoring = value;
                  await this.plugin.saveSettings();

                  // Update the board property name setting state
                  this.updateBoardPropertyNameState(value);

                  if (value) {
                      new Notice('Selective board monitoring enabled', 3000);
                  } else {
                      new Notice('Selective board monitoring disabled - all boards will be monitored', 3000);
                  }
              }));

      // Store reference to board property name setting
      this.boardPropertyNameSetting = new Setting(containerEl)
          .setName('Board property name')
          .setDesc('The frontmatter property name to check in board files (only used when selective monitoring is enabled)')
          .addText(text => text
              .setPlaceholder('kanban-sync')
              .setValue(this.plugin.settings.boardPropertyName)
              .onChange(async (value) => {
                  this.plugin.settings.boardPropertyName = value || 'kanban-sync';
                  await this.plugin.saveSettings();
              }));

      // Set initial state of board property name setting
      this.updateBoardPropertyNameState(this.plugin.settings.selectiveBoardMonitoring);

      new Setting(containerEl)
          .setName('Allow board-specific property names')
          .setDesc('Allow each board to specify which property should be updated in linked notes using "kanban-sync-property-name" in the board\'s frontmatter. When disabled, all boards use the default status property name.')
          .addToggle(toggle => toggle
              .setValue(this.plugin.settings.allowBoardSpecificPropertyName)
              .onChange(async (value) => {
                  this.plugin.settings.allowBoardSpecificPropertyName = value;
                  await this.plugin.saveSettings();

                  if (value) {
                      new Notice('Board-specific property names enabled - board metadata refreshed', 3000);
                  } else {
                      new Notice('Board-specific property names disabled - using default property name for all boards', 3000);
                  }
              }));

      // Add refresh button for board metadata
      new Setting(containerEl)
          .setName('Refresh board metadata')
          .setDesc('Manually refresh the current board\'s metadata to pick up changes to kanban-sync-property-name immediately')
          .addButton(button => button
              .setButtonText('Refresh Now')
              .onClick(() => {
                  this.plugin.refreshBoardMetadata();
                  new Notice('Board metadata refreshed', 2000);
              }));

      new Setting(containerEl)
          .setName('Linked note update mode')
          .setDesc('Choose which linked notes to update when a card is moved between columns')
          .addDropdown(dropdown => dropdown
              .addOption('first', 'First linked note')
              .addOption('all', 'All linked notes')
              .setValue(this.plugin.settings.linkedNoteUpdateMode)
              .onChange(async (value: 'first' | 'all') => {
                  this.plugin.settings.linkedNoteUpdateMode = value;
                  await this.plugin.saveSettings();

                  if (value === 'first') {
                      new Notice('Update mode: First linked note only', 3000);
                  } else {
                      new Notice('Update mode: All linked notes in card', 3000);
                  }
              }));

      // Add description for the linked note update mode
      const linkedNoteDesc = containerEl.createDiv();
      linkedNoteDesc.style.marginTop = '-10px';
      linkedNoteDesc.style.marginBottom = '20px';
      linkedNoteDesc.style.fontSize = '0.9em';
      linkedNoteDesc.style.color = 'var(--text-muted)';
      linkedNoteDesc.innerHTML = `
          <strong>First Linked Note (Default)</strong> - Updates only the property of the first linked note that appears in the card from top to bottom, left to right. E.g: [[Note A]] and [[Note B]] → Only [[Note A]] is updated.<br><br>
          <strong>All Linked Notes</strong> - Updates all notes in the card. E.g: [[Note A]] and [[Note B]] → Both notes will be updated.
      `;

      // Add a test button
      new Setting(containerEl)
          .setName('Test plugin')
          .setDesc('Test with current Kanban board')
          .addButton(button => button
              .setButtonText('Run Test')
              .onClick(() => {
                  this.plugin.runTest();
              }));
  }
}
