# Inactive Board Monitoring

⚠️ **Experimental Feature**: This is a new experimental feature that has been thoroughly tested but might not be as stable as other plugin features.

This feature allows the Kanban Status Updater plugin to monitor and update linked notes even when kanban boards are not actively open in Obsidian. This is particularly useful when other plugins modify kanban boards or when you edit board files directly.

## Overview

By default, the plugin only monitors the currently active (open) kanban board for performance reasons. With inactive board monitoring enabled, the plugin will:

- Monitor all `.md` files that contain the `kanban-plugin` property
- Detect changes made by other plugins (e.g., Tasks plugin context menu actions)
- Update linked note properties even when the kanban board is closed
- Respect all existing plugin settings (selective monitoring, property names, etc.)

## How It Works

### Architecture

The inactive board monitoring uses a **hybrid approach**:

1. **Active Board Monitoring** (unchanged): Uses DOM-based monitoring for the currently open kanban board
2. **Inactive Board Monitoring** (new): Uses file-based monitoring for all other kanban boards

### Components

- **BoardRegistry**: Discovers and tracks all kanban board files in your vault
- **KanbanContentParser**: Parses kanban board content to extract card-lane relationships
- **InactiveBoardMonitor**: Processes file changes and updates linked notes

### Detection Method

The plugin identifies kanban boards by looking for the `kanban-plugin` property in the file's frontmatter:

```yaml
---
kanban-plugin: {}
title: "My Project Board"
---
```

## Configuration

### Enabling the Feature

1. Open Obsidian Settings
2. Go to Community Plugins → Kanban Status Updater
3. Toggle "Monitor inactive boards" to **ON**

### Settings

**Monitor inactive boards**
- **Default**: Disabled (false)
- **Description**: Enable monitoring of kanban boards even when they are not active/open
- **Performance Impact**: Low-Medium (processes file changes only when they occur)

### Important Notes

- This feature is **optional** and disabled by default for backward compatibility
- When disabled, the plugin works exactly as before (active board only)
- All existing settings are respected (selective monitoring, property names, etc.)

## Use Cases

### 1. Tasks Plugin Integration

When using the Tasks plugin with kanban boards:

```markdown
## To Do
- [ ] [[Task 1]] - Important task
- [ ] [[Task 2]] - Another task

## In Progress  
- [ ] [[Task 3]] - Currently working

## Done
- [x] [[Task 4]] - Completed task
```

With inactive monitoring enabled:
1. Right-click on a task in a Tasks query
2. Use "Move to different column" from context menu
3. The linked note's status property is automatically updated
4. Works even if the kanban board is not open

### 2. Direct File Editing

When editing kanban board files directly:
1. Move a card from one lane to another in the markdown
2. Save the file
3. Linked notes are automatically updated

### 3. Other Plugin Integrations

Any plugin that modifies kanban board files will trigger updates:
- Templater scripts that modify boards
- Dataview queries that update board content
- Custom scripts that manipulate kanban files

## Performance Considerations

### Optimizations

- **Debouncing**: File changes are debounced (500ms) to prevent excessive processing
- **Selective Processing**: Only processes files with `kanban-plugin` property
- **Active Board Skip**: Skips processing if the board is currently active (DOM handles it)
- **Caching**: Board registry is cached and refreshed intelligently

### Performance Impact

- **Low-Medium Impact**: Only processes files when they actually change
- **Minimal Overhead**: No continuous polling or background processing
- **Scalable**: Performance scales with the number of kanban boards and frequency of changes

### Recommendations

- Enable only if you need cross-plugin integration
- Monitor performance with large vaults (100+ kanban boards)
- Disable if you experience any performance issues

## Troubleshooting

### Common Issues

**Q: Changes to inactive boards aren't being detected**
- Ensure the board file has `kanban-plugin` property in frontmatter
- Check if selective monitoring is enabled and board is eligible
- Enable debug mode to see processing logs

**Q: Performance seems slower after enabling**
- Check the number of kanban boards in your vault
- Consider using selective monitoring to limit which boards are processed
- Disable the feature if performance is critical

**Q: Some changes are processed twice**
- This is normal - active boards use DOM monitoring, inactive use file monitoring
- The plugin prevents duplicate processing automatically

### Debug Information

Enable debug mode in plugin settings to see:
- Which files are being processed
- Board registry discovery
- Content parsing results
- Update operations

## Technical Details

### File Change Detection

The plugin uses Obsidian's `app.vault.on('modify')` event to detect file changes. This ensures compatibility with all methods of file modification.

### Content Parsing

The parser supports multiple kanban formats:
- JSON-based kanban data (standard kanban plugin format)
- Markdown-based kanban boards
- Mixed content with embedded kanban structures

### Integration with Existing Features

Inactive monitoring respects all existing plugin settings:
- **Selective Board Monitoring**: Only processes eligible boards
- **Board-Specific Property Names**: Uses correct property for each board
- **Linked Note Update Mode**: Updates first or all linked notes as configured

## Migration

### Upgrading from Previous Versions

No migration is required. The feature is disabled by default, so existing functionality remains unchanged.

### Enabling for Existing Vaults

1. Enable the feature in settings
2. The plugin will automatically discover existing kanban boards
3. No manual configuration required

## Best Practices

1. **Start Small**: Enable for a few boards first to test performance
2. **Use Selective Monitoring**: Combine with selective monitoring for better control
3. **Monitor Performance**: Watch for any performance impact in large vaults
4. **Debug Mode**: Use debug mode initially to understand what's being processed
5. **Backup**: Always backup your vault before enabling new features

This feature provides seamless integration with other Obsidian plugins while maintaining the performance and reliability of the original plugin design.
