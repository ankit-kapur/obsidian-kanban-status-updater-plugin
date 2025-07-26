# Linked Note Update Mode Feature

## Overview

The Linked Note Update Mode feature allows you to choose whether to update only the first linked note or all linked notes when a Kanban card is moved between columns. This provides flexibility for different workflows and use cases.

## How It Works

### Default Behavior: First Linked Note
- Updates only the first linked note found in the card (top to bottom, left to right)
- Maintains backward compatibility with existing setups
- Optimal for simple workflows with one primary note per card

### All Linked Notes Mode
- Updates all linked notes found anywhere in the card
- Useful for complex cards with multiple related notes
- Enables advanced project management workflows

## Configuration

### Plugin Settings

**Linked note update mode**: Dropdown with two options:
- **First linked note (Default)**: Updates only the first linked note
- **All linked notes**: Updates all linked notes in the card

### Setting Description

The plugin provides clear descriptions for each mode:

**First Linked Note (Default)** - Updates only the property of the first linked note that appears in the card from top to bottom, left to right. E.g: [[Note A]] and [[Note B]] → Only [[Note A]] is updated.

**All Linked Notes** - Updates all notes in the card. E.g: [[Note A]] and [[Note B]] → Both notes will be updated.

## Use Cases

### First Linked Note Mode (Default)

**Simple Task Management:**
```
- [ ] Complete [[Project Report]] review
```
→ Only "Project Report" is updated

**Primary Note Focus:**
```
- [ ] [[Main Task]] with supporting [[Reference Doc]]
```
→ Only "Main Task" is updated (the primary focus)

### All Linked Notes Mode

**Multi-Note Tasks:**
```
- [ ] Update [[Design Doc]] and [[Implementation Plan]]
```
→ Both "Design Doc" and "Implementation Plan" are updated

**Complex Project Cards:**
```
- [ ] [[Feature A]] implementation
  - [ ] Update [[API Documentation]]
  - [ ] Modify [[User Guide]]
  - [ ] Test with [[Test Cases]]
```
→ All four notes are updated with the new status

**Cross-Referenced Notes:**
```
- [ ] Research phase for [[Project Alpha]]
- [ ] Review [[Market Analysis]] and [[Competitor Study]]
- [ ] Update [[Strategy Document]]
```
→ All linked notes get updated to reflect the current phase

## Examples

### Example 1: Simple Card
```
- [ ] [[My Task]] needs completion
```

**First Mode**: Updates "My Task"
**All Mode**: Updates "My Task"
*Result: Same behavior for simple cards*

### Example 2: Multiple Notes
```
- [ ] [[Note A]] and [[Note B]] require updates
```

**First Mode**: Updates only "Note A"
**All Mode**: Updates both "Note A" and "Note B"

### Example 3: Complex Nested Structure
```
- [ ] [[Project Overview]] planning
- [ ] Research phase
  - [ ] Complete [[Market Research]]
  - [ ] Analyze [[User Feedback]]
- [ ] Implementation
  - [ ] Update [[Technical Spec]]
  - [ ] Modify [[Design System]]
```

**First Mode**: Updates only "Project Overview"
**All Mode**: Updates all five linked notes:
- Project Overview
- Market Research  
- User Feedback
- Technical Spec
- Design System

### Example 4: Mixed Content
```
- [ ] Review [[Document A]] for accuracy
- [ ] Some text without links
- [ ] Also check [[Document B]] and [[Document C]]
- [ ] Final review of [[Document D]]
```

**First Mode**: Updates only "Document A"
**All Mode**: Updates "Document A", "Document B", "Document C", and "Document D"

## Technical Details

### Link Detection
- Finds all `a.internal-link` elements within the card
- Supports both `data-href` and `href` attributes
- Ignores links without valid href attributes
- Processes links in document order (top to bottom, left to right)

### Performance
- First mode: Single query selector (optimal performance)
- All mode: Query selector all (minimal performance impact)
- Both modes use the same underlying update mechanism

### Error Handling
- Invalid links are skipped gracefully
- Missing notes are logged but don't stop processing
- Each note update is independent (one failure doesn't affect others)

## Migration Guide

### From First to All Mode
1. Go to plugin settings
2. Change "Linked note update mode" to "All linked notes"
3. Test with a few cards to verify behavior
4. All previously single-note cards will continue working
5. Multi-note cards will now update all linked notes

### From All to First Mode
1. Change setting back to "First linked note"
2. Only the first note in each card will be updated going forward
3. Previously updated notes retain their last status
4. No data loss occurs during the switch

## Best Practices

### When to Use First Mode
- Simple task management workflows
- One primary note per card
- Performance is critical
- Clear single-responsibility cards

### When to Use All Mode
- Complex project management
- Multi-document workflows
- Cross-referenced note systems
- Comprehensive status tracking

### Card Design Tips

**For First Mode:**
- Put the most important note first
- Use clear, single-focus cards
- Consider splitting complex cards

**For All Mode:**
- Group related notes logically
- Use consistent naming conventions
- Consider the impact of bulk updates

## Troubleshooting

### Not All Notes Being Updated
1. Verify "All linked notes" mode is selected
2. Check that links are properly formatted as `[[Note Name]]`
3. Ensure notes exist in the vault
4. Enable debug mode to see which notes are detected

### Wrong Note Being Updated in First Mode
1. Check the order of links in the card
2. The first link (top to bottom, left to right) is always selected
3. Reorder links if needed or switch to All mode

### Performance Issues
1. First mode is more performant for large cards
2. All mode processes more notes but impact is usually minimal
3. Consider card complexity and vault size

## Examples in Action

### Before: Card in "To Do" Column
```
- [ ] [[Design Doc]] and [[Implementation Plan]] review
```

**Both notes have:**
```yaml
---
status: To Do
---
```

### After: Card Moved to "In Progress" Column

**First Mode Result:**
- Design Doc: `status: In Progress`
- Implementation Plan: `status: To Do` (unchanged)

**All Mode Result:**
- Design Doc: `status: In Progress`
- Implementation Plan: `status: In Progress`

This feature enables flexible note management strategies to match your specific workflow needs.
