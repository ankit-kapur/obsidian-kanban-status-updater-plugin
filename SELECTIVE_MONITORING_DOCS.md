# Selective Board Monitoring Feature

## Overview

The Selective Board Monitoring feature allows you to choose which Kanban boards the plugin should monitor for status updates. This is useful when you have many Kanban boards but only want the plugin to act on specific ones.

## How It Works

### Default Behavior (Backward Compatible)
- By default, selective monitoring is **disabled**
- The plugin monitors **all** Kanban boards (existing behavior)
- No changes needed to existing setups

### Selective Monitoring Enabled
- Plugin only monitors boards with a specific frontmatter property set to `true`
- Boards without the property or with the property set to `false` are ignored
- You can customize the property name to check

## Configuration

### Plugin Settings

1. **Selective Board Monitoring**: Toggle to enable/disable the feature
2. **Board Property Name**: The frontmatter property to check (default: `kanban-plugin`)

### Board Configuration

Add the specified property to your Kanban board files' frontmatter:

#### Example 1: Using Default Property Name

```yaml
---
kanban-plugin: true
title: "My Project Board"
---

# My Project Board

## To Do
- [[Task 1]]
- [[Task 2]]

## In Progress
- [[Task 3]]

## Done
- [[Task 4]]
```

#### Example 2: Using Custom Property Name

If you set the property name to `monitor-status` in settings:

```yaml
---
monitor-status: true
title: "Important Project"
author: "John Doe"
---

# Important Project Board
```

#### Example 3: Board That Will Be Ignored

```yaml
---
kanban-plugin: false
title: "Archive Board"
---

# Archive Board
```

Or simply omit the property entirely:

```yaml
---
title: "Personal Notes"
---

# Personal Notes Board
```

## Use Cases

### 1. Project-Specific Monitoring
- Enable monitoring only for active project boards
- Keep personal or archive boards unmonitored

### 2. Team Collaboration
- Monitor shared team boards
- Ignore individual scratch boards

### 3. Performance Optimization
- Reduce processing overhead on large vaults
- Focus monitoring on boards that matter

## Important Notes

### Property Value Requirements
- The property must be **exactly** `true` (boolean)
- String values like `"true"` will **not** work
- Any other value (`false`, `null`, numbers, etc.) means the board will be ignored

### Caching
- Board eligibility is cached for performance
- Cache is cleared when:
  - Settings are changed
  - Switching between boards
  - Plugin is reloaded

### Notifications
- When debug mode is enabled, you'll see notifications about which boards are monitored/skipped
- This helps verify the feature is working correctly

## Troubleshooting

### Board Not Being Monitored
1. Check that selective monitoring is enabled in settings
2. Verify the frontmatter property is exactly `true` (not `"true"`)
3. Ensure the property name matches your settings
4. Enable debug mode to see monitoring status

### All Boards Being Monitored
1. Check if selective monitoring is disabled (default behavior)
2. Verify you're using the correct property name in settings

### Performance Issues
- The feature includes caching to minimize performance impact
- When disabled, there's virtually no overhead
- Consider using selective monitoring on large vaults with many boards

## Migration Guide

### From Previous Versions
- No action required - feature is disabled by default
- Existing boards will continue to work as before
- Enable selective monitoring only when you want to use it

### Enabling Selective Monitoring
1. Go to plugin settings
2. Enable "Selective board monitoring"
3. Set your preferred property name (or keep default)
4. Add the property to boards you want monitored
5. Test with debug mode enabled to verify behavior

## Examples

### Scenario: Mixed Board Types

```yaml
# Active project board - WILL be monitored
---
kanban-plugin: true
project: "Website Redesign"
---

# Website Redesign Board
```

```yaml
# Archive board - will NOT be monitored
---
kanban-plugin: false
project: "Old Project"
archived: true
---

# Old Project Archive
```

```yaml
# Personal notes - will NOT be monitored
---
title: "Personal Tasks"
---

# Personal Tasks
```

This setup ensures only the active project board is monitored for status updates.
