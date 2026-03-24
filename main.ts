import {
  App,
  Notice,
  parseYaml,
  Plugin,
  PluginSettingTab,
  Setting,
  stringifyYaml,
  WorkspaceLeaf,
  View,
  TFile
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
}

const DEFAULT_SETTINGS: KanbanStatusUpdaterSettings = {
  statusPropertyName: 'status',
  showNotifications: false,
  debugMode: false  // Default to false for better performance
}

export default class KanbanStatusUpdaterPlugin extends Plugin {
  settings: KanbanStatusUpdaterSettings;
  
  // Track active observers to disconnect them when not needed
  private currentObserver: MutationObserver | null = null;
  private isProcessing = false;
  private activeKanbanBoard: HTMLElement | null = null;
  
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
      
      // Also listen for file changes - when kanban file is modified (e.g., archiving cards)
      this.registerEvent(
          this.app.metadataCache.on('changed', this.onKanbanFileChanged.bind(this))
      );
      this.log('Registered file change listener');
      
      // Watch for active leaf changes to only observe the current Kanban board
      this.registerEvent(
          this.app.workspace.on('active-leaf-change', this.onActiveLeafChange.bind(this))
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
  }
  
  // Check if the active leaf is a Kanban board
  onActiveLeafChange(leaf: WorkspaceLeaf) {
      this.checkForActiveKanbanBoard();
  }
  
  // Handle kanban file changes - triggered when cards are archived or modified
  onKanbanFileChanged(file: TFile) {
      this.log(`File changed: ${file.path}`);
      
      // Check if this is a kanban file (has kanban-plugin frontmatter)
      const metadata = this.app.metadataCache.getFileCache(file);
      if (!metadata?.frontmatter || metadata.frontmatter['kanban-plugin'] !== 'board') {
          return;
      }
      
      this.log(`Kanban file changed: ${file.name}`);
      
      // Process all cards in this kanban board
      this.processKanbanFile(file);
  }
  
  // Process all cards in a kanban file and update their statuses
  async processKanbanFile(file: TFile) {
      try {
          // Read the file content
          const content = await this.app.vault.read(file);
          
          // Split by lanes (## headers)
          const lines = content.split('\n');
          let currentLane = '';
          
          for (const line of lines) {
              // Match lane headers (## LaneName)
              const laneMatch = line.match(/^##\s+(.+)$/);
              if (laneMatch) {
                  currentLane = laneMatch[1].trim();
                  this.log(`Found lane: ${currentLane}`);
                  continue;
              }
              
              // Skip separators
              if (line.trim() === '***' || line.trim().startsWith('%%')) {
                  continue;
              }
              
              // Match card links: - [ ] ![[NoteName]] or - [ ] [[NoteName]] or - [x] for done
              const cardMatch = line.match(/- \[.?\] (!?\[\[([^\]|]+)(?:\|[^\]]+)?\]\])/);
              if (cardMatch && currentLane) {
                  const noteName = cardMatch[2].trim();
                  this.log(`Found card: ${noteName} in lane: ${currentLane}`);
                  
                  // Update the note status
                  await this.updateNoteStatus(noteName, currentLane);
              }
          }
      } catch (error) {
          this.log(`Error processing kanban file: ${error.message}`);
      }
  }
  
  checkForActiveKanbanBoard() {
    // First disconnect any existing observers
    this.disconnectObservers();
    
    // Get the active leaf using the non-deprecated API
    const activeLeaf = this.app.workspace.getLeaf(false);
    if (!activeLeaf) {
      this.log('No active leaf found');
      return;
    }
    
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
        
        // Debug: log what's in the content
        this.log('Content element found, checking for kanban...');
        this.log('Content classes: ' + contentEl.className);
        
        // Check if this is a Kanban board - try multiple selectors
        let kanbanBoard = contentEl.querySelector('.kanban-plugin__board');
        
        // If not found, try alternative selectors
        if (!kanbanBoard) {
          // Maybe it's wrapped differently with Archive
          kanbanBoard = contentEl.querySelector('.kanban-plugin');
        }
        if (!kanbanBoard) {
          // Look for any kanban-related element
          kanbanBoard = contentEl.querySelector('[class*="kanban"]');
        }
        
        if (kanbanBoard) {
            this.log('Found active Kanban board, setting up observer');
            
            // Store reference to active board
            this.activeKanbanBoard = kanbanBoard as HTMLElement;
            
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
    if (!this.activeKanbanBoard) {
      return;
    }
    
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
  
  processElement(element: HTMLElement) {
      try {
          // Only process if inside our active Kanban board
          if (!this.activeKanbanBoard || !element.closest('.kanban-plugin__board')) {
              this.log('Element NOT in active Kanban board. Skipping.');
              return;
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
  
  /**
   * Extract the note path from different link formats in Kanban:
   * - [[NoteName]] - simple wikilink
   * - [[NoteName|Display Text]] - wikilink with alias
   * - ![[NoteName]] - embed
   * - ![[NoteName|Display Text]] - embed with alias
   * 
   * IMPORTANT: Only look at the FIRST link in the item title, not links inside note content
   */
  extractLinkPath(itemElement: HTMLElement): string | null {
      // Get the item title element - this contains the card's link
      const titleElement = itemElement.querySelector('.kanban-plugin__item-title');
      if (!titleElement) {
          this.log('No .kanban-plugin__item-title found');
          return null;
      }
      
      // Strategy 1: Look for EMBEDS first (![[NoteName]]) - these are most common in Kanban
      // Check for .internal-embed OR any element with src attribute starting with ^
      const embedLink = titleElement.querySelector('.internal-embed, [src^="^"], [data-src]');
      if (embedLink) {
          // Check various possible attributes for the link path
          const src = embedLink.getAttribute('src') || embedLink.getAttribute('data-src');
          const alt = embedLink.getAttribute('alt');
          
          this.log(`Found embed in title: src: ${src}, alt: ${alt}`);
          
          if (src) {
              // src might be ^filename - extract just the name
              const cleanSrc = src.replace(/^[!^]|\^.*$/g, '');
              if (cleanSrc && cleanSrc !== '^') {
                  return cleanSrc;
              }
          }
          if (alt) {
              return alt;
          }
      }
      
      // Strategy 2: Look for regular internal links [[NoteName]]
      const internalLink = titleElement.querySelector('a.internal-link');
      if (internalLink) {
          const dataHref = internalLink.getAttribute('data-href');
          const href = internalLink.getAttribute('href');
          
          this.log(`Found internal link in title: ${internalLink.textContent}, data-href: ${dataHref}, href: ${href}`);
          
          // Only return if it looks like a valid note path (not containing spaces or slashes that indicate content links)
          if (dataHref && !dataHref.includes(' ')) {
              return dataHref;
          }
          if (href && !href.startsWith('#') && !href.includes('://') && !href.includes(' ')) {
              return href;
          }
      }
      
      // Strategy 3: Parse the title text as fallback
      const titleText = titleElement.textContent || '';
      this.log(`Title text: ${titleText}`);
      
      // Match ![[NoteName]] or ![[NoteName|Alias]] pattern first (embeds)
      const embedMatch = titleText.match(/!\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/);
      if (embedMatch) {
          const noteName = embedMatch[1].trim();
          this.log(`Found embed in title text: ${noteName}`);
          return noteName;
      }
      
      // Match [[NoteName]] or [[NoteName|Alias]] pattern
      const wikiLinkMatch = titleText.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/);
      if (wikiLinkMatch) {
          const noteName = wikiLinkMatch[1].trim();
          this.log(`Found wikilink in title text: ${noteName}`);
          return noteName;
      }
      
      this.log('No link found in title');
      return null;
  }
  
  processKanbanItem(itemElement: HTMLElement) { // itemElement will be of class `kanban-plugin__item`
      try {

          // Extract link path using new multi-strategy method
          const linkPath = this.extractLinkPath(itemElement);
          
          if (!linkPath) {
            this.log('🚫 Could not extract link path from item');
            return;
          }
          this.log(`🔗 Link path: ${linkPath}`);

          // Find the lane (column) this item is in
          const lane = itemElement.closest('.kanban-plugin__lane');
          if (!lane) { 
            this.log('🚫 No lane found for item');
            return; 
          }
          
          // Get column name from the lane header - try multiple selectors
          let laneHeader = lane.querySelector('.kanban-plugin__lane-header-wrapper .kanban-plugin__lane-title');
          if (!laneHeader) {
            // Try alternative selector for Archive sections
            laneHeader = lane.querySelector('.kanban-plugin__lane-title');
          }
          if (!laneHeader) {
            // Try getting the header from any h2 element in the lane
            laneHeader = lane.querySelector('h2');
          }
          
          if (!laneHeader) { 
            return; 
          }
          
          const columnName = laneHeader.textContent.trim();
          this.log(`✅ Got lane name: ${columnName}`);
          
          this.log(`Processing card with link to "${linkPath}" in column "${columnName}"`);
          
          // Update the linked note's status
          this.updateNoteStatus(linkPath, columnName);
          
      } catch (error) {
          this.log(`Error in processKanbanItem: ${error.message}`);
      }
  }
  
  async updateNoteStatus(notePath: string, status: string) {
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
          
          if (metadata?.frontmatter && metadata.frontmatter[this.settings.statusPropertyName]) {
              oldStatus = metadata.frontmatter[this.settings.statusPropertyName];
          }
          
          // Only update if status has changed
          if (oldStatus !== status) {
              // Use the processFrontMatter API to update the frontmatter
              await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
                  // Set the status property
                  frontmatter[this.settings.statusPropertyName] = status;
              });
              
              // Show notification if enabled
              if (this.settings.showNotifications) {
                  if (oldStatus) {
                      new Notice(`Updated ${this.settings.statusPropertyName}: "${oldStatus}" → "${status}" for ${file.basename}`, 3000);
                  } else {
                      new Notice(`Set ${this.settings.statusPropertyName}: "${status}" for ${file.basename}`, 3000);
                  }
              }
              
              this.log(`Updated status for ${file.basename} to "${status}"`);
          } else {
              this.log(`Status already set to "${status}" for ${file.basename}, skipping update`);
          }
      } catch (error) {
          this.log(`Error updating note status: ${error.message}`);
          if (this.settings.showNotifications) {
              new Notice(`⚠️ Error updating status: ${error.message}`, 3000);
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
  
  constructor(app: App, plugin: KanbanStatusUpdaterPlugin) {
      super(app, plugin);
      this.plugin = plugin;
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
