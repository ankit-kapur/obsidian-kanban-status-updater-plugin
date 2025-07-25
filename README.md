# Kanban Status Updater

This is a plugin for making [Kanban boards]((https://github.com/mgmeyers/obsidian-kanban)) more useful in [Obsidian](https://obsidian.md). When you move a card from one column to another, a property on the card's linked note is updated automatically to the column name. 


![demo](demo.gif)

## Do I need it?

With this plugin you can make other kinds of views that are not confined to your board, for eg. if you wanted to see open tasks across multiple boards you could write a `dataview` query for all notes with `status != 'Done'`

Alternative I found to this ([MetaEdit plugin](https://github.com/chhoumann/MetaEdit)) was slow and buggy, I decided to use a different approach to make a lightweight plugin that is snappy and just works.

## Features

- Auto-updates a frontmatter property (default: "status") when a card is moved on a Kanban board
- Performance optimized: only monitors the currently active Kanban board
- Customizable property name
- Visual feedback when properties are updated
- Debug mode for troubleshooting
- **Selective board monitoring**: Choose which boards to monitor based on frontmatter properties

## Installation

### From Obsidian Community Plugins

1. Open Obsidian Settings
2. Go to Community Plugins and disable Safe Mode (if enabled)
3. Click "Browse" and search for "Kanban Status Updater"
4. Click Install, then Enable

### Manual Installation

1. Download the latest release from the [GitHub repository](https://github.com/yourusername/obsidian-kanban-status-updater/releases)
2. Extract the zip file into your Obsidian vault's `.obsidian/plugins/` folder
3. Restart Obsidian and enable the plugin in Settings > Community Plugins

## Requirements

- [Obsidian Kanban plugin](https://github.com/mgmeyers/obsidian-kanban) must be installed and enabled
- Kanban cards must contain internal links to notes (e.g., `[[Note Title]]`)

## Usage

1. Create a Kanban board using the Obsidian Kanban plugin
2. Add cards with links to notes (e.g., `[[My Note]]`)
3. When you move a card to a different column, the linked note's status property will automatically update to match the column name

No additional configuration is required for basic functionality.

## Configuration

The plugin can be configured in the Settings tab:

- **Status property name**: The name of the property to update in the note's frontmatter (default: "status")
- **Show notifications**: Toggle notifications when a status is updated
- **Debug mode**: Enable detailed logging to console (reduces performance, only use for troubleshooting)
- **Selective board monitoring**: Enable to monitor only specific boards (see below)
- **Board property name**: The frontmatter property to check when selective monitoring is enabled (default: "kanban-plugin")

There's also a "Test plugin" button that will scan for Kanban items on the active board to verify the plugin is working.

## Selective Board Monitoring

The selective board monitoring feature allows you to choose which Kanban boards the plugin should monitor for status updates. This is useful when you have many Kanban boards but only want the plugin to act on specific ones.

### How It Works

**Default Behavior (Backward Compatible):**
- By default, selective monitoring is **disabled**
- The plugin monitors **all** Kanban boards (existing behavior)
- No changes needed to existing setups

**Selective Monitoring Enabled:**
- Plugin only monitors boards with a specific frontmatter property set to `true`
- Boards without the property or with the property set to `false` are ignored
- You can customize the property name to check

### Setting Up Selective Monitoring

1. **Enable the Feature**: In plugin settings, toggle "Selective board monitoring"
2. **Set Property Name**: Choose the frontmatter property to check (default: `kanban-plugin`)
3. **Configure Your Boards**: Add the property to boards you want monitored

### Board Configuration Examples

**Board that WILL be monitored:**
```yaml
---
kanban-plugin: true
title: "Active Project Board"
---

# Active Project Board
```

**Board that will NOT be monitored:**
```yaml
---
kanban-plugin: false
title: "Archive Board"
---

# Archive Board
```

**Board that will NOT be monitored (no property):**
```yaml
---
title: "Personal Notes"
---

# Personal Notes
```

### Important Notes

- The property must be **exactly** `true` (boolean), not `"true"` (string)
- Any other value (`false`, `null`, numbers, etc.) means the board will be ignored
- When selective monitoring is disabled, all boards are monitored (default behavior)

## Performance Considerations

This plugin is designed to minimize performance impact by:

- Only monitoring the currently active Kanban board
- Disconnecting observers when switching to other views
- Processing a limited number of mutations
- Only updating notes when the status actually changes
- Caching board eligibility checks to avoid repeated frontmatter reads
- Minimal overhead when selective monitoring is disabled

If you experience any performance issues, try:
- Disabling Debug Mode in the settings
- Using selective board monitoring to reduce the number of monitored boards

## Troubleshooting

If the plugin isn't working as expected:

1. **Make sure your Kanban cards contain internal links** to notes (`[[Note Title]]`)
2. **Check that the Kanban plugin is installed and enabled**
3. **Verify you're viewing a Kanban board** (plugin only works with the active board)
4. **Check selective monitoring settings** if enabled:
   - Ensure the board has the required property set to `true` (boolean)
   - Verify the property name matches your settings
   - Enable debug mode to see which boards are monitored/skipped
5. **Enable Debug Mode** temporarily and check the console (Ctrl+Shift+I) for logs

## Compatibility

- Requires Obsidian v1.1.0 or higher
- Requires Obsidian Kanban plugin v1.3.0 or higher

## If you find this plugin helpful,
- ⭐️ Star the [GitHub repository](https://github.com/ankit-kapur/obsidian-kanban-status-updater-plugin)
- ⚠️ Report any [issues](https://github.com/ankit-kapur/obsidian-kanban-status-updater-plugin/issues)
- ⬆️ Submit [pull requests](https://github.com/ankit-kapur/obsidian-kanban-status-updater-plugin/pulls) for new features or bug fixes
