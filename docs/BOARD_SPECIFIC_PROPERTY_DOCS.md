# Board-Specific Property Names Feature

## Overview

The Board-Specific Property Names feature allows each Kanban board to specify which property should be updated in linked notes when cards are moved between columns. This provides flexibility for different types of boards to update different properties.

## How It Works

### Default Behavior (Feature Disabled)
- All boards use the same property name defined in plugin settings (default: "status")
- Consistent behavior across all boards
- Backward compatible with existing setups

### Board-Specific Property Names (Feature Enabled)
- Each board can specify its own property name using `kanban-sync-property-name` in frontmatter
- Boards without this property fall back to the default property name
- Different boards can update different properties in linked notes

## Configuration

### Plugin Settings

1. **Allow board-specific property names**: Toggle to enable/disable the feature
2. **Status property name**: Default property name used when boards don't specify their own

### Board Configuration

Add `kanban-sync-property-name` to your board's frontmatter to specify which property should be updated:

#### Example 1: Planning Board

```yaml
---
kanban-sync: true
kanban-sync-property-name: quarter
title: "Project Planning Board"
---

# Project Planning Board

## Q1 2024
- [[Feature A]]
- [[Bug Fix B]]

## Q2 2024
- [[Feature C]]

## Q3 2024
- [[Feature D]]

## Q4 2024
- [[Feature E]]
```

When cards are moved in this board, the `quarter` property will be updated in linked notes.

#### Example 2: Category Board

```yaml
---
kanban-sync: true
kanban-sync-property-name: category
title: "Content Categories"
---

# Content Categories

## Articles
- [[How to Guide]]
- [[Tutorial Post]]

## Videos
- [[Demo Video]]

## Documentation
- [[API Reference]]
```

When cards are moved in this board, the `category` property will be updated in linked notes.

#### Example 3: Default Behavior

```yaml
---
kanban-sync: true
title: "Task Board"
---

# Task Board

## To Do
- [[Task 1]]

## In Progress
- [[Task 2]]

## Done
- [[Task 3]]
```

This board doesn't specify a custom property, so it will use the default property name from plugin settings.

## Use Cases

### 1. Multi-Dimensional Project Management
- **Planning Board**: Updates `quarter` property
- **Priority Board**: Updates `priority` property  
- **Status Board**: Updates `status` property
- **Team Board**: Updates `assignee` property

### 2. Content Management
- **Category Board**: Updates `category` property
- **Status Board**: Updates `publication_status` property
- **Priority Board**: Updates `priority` property

### 3. Academic/Research
- **Progress Board**: Updates `research_phase` property
- **Priority Board**: Updates `importance` property
- **Timeline Board**: Updates `semester` property

## Property Creation

- If the specified property doesn't exist in a linked note, it will be created automatically
- Properties are added to the frontmatter of the linked note
- Existing properties are updated with new values

## Important Notes

### Property Name Requirements
- Must be a valid YAML property name
- Should not contain spaces (use underscores or hyphens instead)
- Case-sensitive
- Whitespace is automatically trimmed

### Validation
- Empty strings are ignored (falls back to default)
- Non-string values are ignored (falls back to default)
- Invalid property names may cause YAML parsing issues

### Performance
- Property name lookup is cached for performance
- Minimal overhead when feature is disabled
- Board-specific settings are read from frontmatter on demand

## Examples in Action

### Before Moving Card

**Board Frontmatter:**
```yaml
kanban-sync-property-name: quarter
```

**Linked Note Frontmatter:**
```yaml
---
title: "Feature A"
quarter: Q1 2024
---
```

### After Moving Card to "Q2 2024" Column

**Linked Note Frontmatter:**
```yaml
---
title: "Feature A"
quarter: Q2 2024
---
```

### Creating New Property

**Board Frontmatter:**
```yaml
kanban-sync-property-name: priority
```

**Linked Note Before (no priority property):**
```yaml
---
title: "Task 1"
---
```

**Linked Note After Moving to "High" Column:**
```yaml
---
title: "Task 1"
priority: High
---
```

## Troubleshooting

### Property Not Being Updated
1. Check that "Allow board-specific property names" is enabled in settings
2. Verify the board has `kanban-sync-property-name` in frontmatter
3. Ensure the property name is a valid string
4. Check that selective board monitoring allows the board (if enabled)

### Invalid Property Names
- Avoid spaces in property names
- Use underscores or hyphens instead: `research_phase` or `research-phase`
- Ensure the property name is quoted if it contains special characters

### Fallback Behavior
- If `kanban-sync-property-name` is empty, invalid, or missing, the default property name is used
- This ensures boards always work even with configuration errors

## Migration Guide

### Enabling the Feature
1. Go to plugin settings
2. Enable "Allow board-specific property names"
3. Add `kanban-sync-property-name` to boards that need custom properties
4. Test with a few boards before rolling out widely

### Disabling the Feature
1. Disable "Allow board-specific property names" in settings
2. All boards will revert to using the default property name
3. Existing custom properties in notes remain unchanged
4. Future updates will use the default property name
