# JellyFlow - Modern UI Redesign
## Complete Feature Documentation

### 🎨 The Jelly Aesthetic

JellyFlow now features a cutting-edge design that combines:

- **Glassmorphism UI**: Translucent, frosted-glass panels with backdrop blur effects
- **Dark Mode**: Deep navy/charcoal background with dark theme optimized for extended usage
- **Bio-luminescent Accents**: 
  - Neon Cyan (#00d4ff) - Primary accent
  - Electric Purple (#d946ef) - Secondary accent
  - Vibrant Green (#10b981) - Success states
  - Neon Pink (#ec4899) - Edges and highlights

- **Fluid Animations**: All transitions use custom cubic-bezier timing for elastic, bouncy feel
- **Custom Scrollbars**: Cyan-glowing scrollbars that match the theme
- **Gradient Effects**: Gradient text for titles, gradient button hover states

---

## 📐 Layout Architecture

### Split-Pane Workspace (The Core Layout)

The application uses a **side-by-side split-pane design** for maximum productivity:

```
┌─────────────────────────────────────────────────────────┐
│                    TOP BAR (Navigation)                  │
├──────────────────────┬──────────────────────────────────┤
│                      │                                   │
│   Left Pane:         │  Right Pane:                     │
│   JSON Editor        │  Canvas Area                     │
│   (Monaco Editor)    │  (Mermaid + Zoom Controls)       │
│                      │                                   │
│                      │                                   │
│   [50%]              │  [50%]                           │
│                      │                                   │
│                      │                                   │
└──────────────────────┴──────────────────────────────────┘
```

### Left Pane: JSON Input Editor

- **Technology**: Monaco Editor (Same engine as VS Code)
- **Features**:
  - Real-time syntax highlighting for JSON
  - Bracket matching and auto-indentation
  - Line numbers and word wrapping
  - Format on paste (auto-format JSON when pasted)
  - Linting indicators for JSON errors
  
- **Header**: Shows "JSON Input" label and validation errors in real-time
- **Responsive**: Smoothly scales when dragging the divider

### Right Pane: Flowchart Canvas

- **Default View**: Interactive Mermaid diagram with pan/zoom capabilities
- **Alternative View**: Toggle to raw Mermaid code for manual editing
- **Zoom Controls**:
  - **+ Button**: Zoom in (up to 4x)
  - **⊙ Button**: Reset zoom to fit
  - **− Button**: Zoom out (down to 0.5x)
  - **Mouse Wheel**: Scroll to zoom (configurable step)
  
- **Drag to Pan**: Click and drag the diagram to pan around
- **Infinite Canvas**: Supports large, complex flowcharts

### Center Divider: Draggable Separator

- **Visual Indicator**: Subtle gradient line
- **Hover Effect**: Glowing cyan line on hover
- **Drag to Resize**: Click and drag to resize panes (min 20%, max 80%)
- **Cursor Change**: Changes to col-resize cursor when hoverable

---

## 🎯 Key Features

### 1. **File Upload & Drag-Drop**

#### Upload Button
- Located in top toolbar
- Opens file picker for `.json` files
- Accepts files up to 500KB
- Auto-validates file before loading

#### Drag & Drop Zone
- **Global Drop Zone**: Drop files anywhere on the page
- **Visual Feedback**: 
  - Overlay blur effect when dragging over
  - Pulsing glow animation on drop zone
  - Animated "drop here" message
- **Smart Detection**: Only accepts `.json` files
- **Error Handling**: Shows clear error messages for invalid files

### 2. **Real-Time Status Feedback**

#### Status Badge
Located in top-right of toolbar:
- **Idle**: Hidden (app ready)
- **Pending**: Yellow badge with animated loader "Processing..."
- **Complete**: Green badge with checkmark "✓ Complete"
- **Failed**: Red badge with X mark "✗ Failed"

#### Error Messages
- Inline validation errors shown below JSON editor
- Color-coded: Red for errors, Yellow for warnings
- Real-time updates as you type

### 3. **Loading Animation**

#### Custom Jelly Loading
- **Three Animated Dots**: Move up and down in wave pattern
- **Gradient Colors**: Cyan to Purple gradient
- **Breathing Motion**: Combines movement with opacity changes
- **Pulse Effect**: Slight scale animation for jellyfish effect
- **Continuous Loop**: Smooth, calming animation

#### Status Text
- Shows "AI is parsing your JSON..." during processing
- Updates based on actual job status
- Faster polling (500ms) for responsive feedback

### 4. **Code View Toggle**

#### Diagram View (Default)
- Shows rendered Mermaid flowchart
- Interactive with zoom/pan
- Beautiful styling with glassmorphism
- Color-coded nodes:
  - Start/End nodes: Cyan background
  - Process nodes: Blue background
  - Decision nodes: Purple background

#### Code View (Alternative)
- Shows raw Mermaid syntax
- Monaco Editor for editing
- Full line numbers and syntax highlighting
- Read/Write capable - users can manually tweak code
- Real-time preview updates

#### Toggle Switch
- Elegant toggle button in canvas toolbar
- Smooth transitions between views
- Persistence across interactions

### 5. **Export & Copy Functions**

#### Copy Mermaid Code
- One-click copy to clipboard
- Toast notification on successful copy
- Green success indicator
- Positioned in canvas toolbar
- Disabled when no diagram available

#### Export as PNG (Coming Soon)
- Button visible in UI
- Greyed out (disabled state)
- Placeholder for future development
- Uses browser print functionality as workaround

---

## 🎨 Color System & Theming

### Color Palette

| Color | Usage | Value |
|-------|-------|-------|
| Cyan | Primary accents, borders | #00d4ff |
| Purple | Secondary accents | #d946ef |
| Green | Success states | #10b981 |
| Pink | Edges, connectors | #ec4899 |
| Dark | Backgrounds | #0f172a |
| Darker | Darker backgrounds | #0a0e27 |
| Glass | Semi-transparent panels | rgba(30, 41, 59, 0.5) |
| Text Primary | Main text | #f1f5f9 |
| Text Secondary | Secondary text | #cbd5e1 |
| Text Muted | Disabled/helper text | #94a3b8 |

### Glassmorphism Effect

```css
.glass-panel {
  background: rgba(30, 41, 59, 0.5);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(148, 163, 184, 0.1);
  border-radius: 12px;
}
```

**Effect**: Translucent panels with frosted glass appearance through content

---

## ⚡ Animations & Transitions

### Keyframe Animations

#### Jelly Pulse
```
Scale: 1 → 1.1 → 1
Opacity: 0.8 → 1 → 0.8
Duration: 1.5s
```
Used for: Loading indicators, pulsing elements

#### Breathing Motion
```
ScaleY: 1 → 1.2 → 1
Duration: 2s
```
Used for: Jelly shape loading animation

#### Float Up
```
TranslateY: 0 → -20px
Opacity: 1 → 0
Duration: 3s
```
Used for: Drag zone icons, particle effects

### Transitions

**Default**: All elements use smooth cubic-bezier transitions
```css
transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
```

**Purpose**: Elastic, bouncy feel for responsive feedback

---

## 🚀 Interactive Features

### Floating Action Buttons (FABs)

#### Zoom Controls (on canvas)
- **Position**: Bottom-right corner of canvas
- **Style**: Circular buttons with gradient background
- **Actions**:
  - Zoom In (+)
  - Reset Zoom (⊙)
  - Zoom Out (−)
- **Hover Effect**: Scale up + glow effect

#### Interactive States
- **Hover**: Increases size, adds glow shadow
- **Active**: Scale slightly smaller (press effect)
- **Disabled**: 50% opacity

### Button Styles

#### Glass Button (Default)
```css
background: rgba(0, 212, 255, 0.1);
border: 1px solid rgba(0, 212, 255, 0.3);
border-radius: 8px;
```
- Primary action buttons
- Light hover effect

#### Glass Button (Danger)
```css
background: rgba(239, 68, 68, 0.1);
border: 1px solid rgba(239, 68, 68, 0.3);
```
- Warning/Delete actions
- Red color scheme

---

## 📱 Responsive Behavior

### Desktop (>1200px)
- Full split-pane layout
- Normal font sizes
- All features available

### Tablet (768px - 1200px)
- Reduced editor font size (12px)
- Panes still visible
- Touch-friendly controls

### Mobile (<768px)
- **Not fully optimized** - Recommend desktop for best experience
- Smaller FAB buttons
- Stacked layout option (future)

---

## 🔧 Technical Stack

### New Dependencies
- `@monaco-editor/react` - Code editor with syntax highlighting
- `react-zoom-pan-pinch` - Zoom/pan functionality for canvas
- `framer-motion` - Smooth animations and transitions
- `react-resizable-panels` - Draggable pane dividers

### Browser Requirements
- Modern browsers with ES2020+ support
- WebGL support (for mermaid rendering)
- CSS Backdrop Filter support

---

## 🎓 Usage Guide

### For First-Time Users

1. **Open Application**: Navigate to http://localhost:5173
2. **Input JSON**:
   - Paste JSON directly in left pane, OR
   - Click "Upload JSON" button
   - Drag & drop a .json file anywhere
3. **Generate Flowchart**:
   - Click the "Generate" button in top toolbar
   - Wait for "AI is parsing your JSON..." animation
4. **View Results**:
   - Automatically renders in right pane
   - Zoom in/out with buttons or mouse wheel
   - Pan by clicking and dragging
5. **Export Code**:
   - Click "Copy Code" to copy Mermaid syntax
   - Switch to "Code View" to see/edit raw syntax

### Advanced Features

#### Resize Panes
- Drag the center divider left/right
- Minimum 20%, maximum 80% width
- Persists during session

#### Manual Editing
- Switch to Code View toggle
- Edit Mermaid syntax directly
- Watch diagram update in real-time

#### Error Debugging
- Check JSON syntax in left pane (shows line errors)
- View Mermaid code in Code View toggle
- Error messages appear in red below JSON

---

## 🐛 Known Limitations

1. **Export PNG**: Not yet implemented (use browser print as workaround)
2. **Mobile**: UI not optimized for mobile devices yet
3. **Large Files**: Files >500KB not accepted
4. **Nesting Depth**: JSON structures deeper than 15 levels are truncated
5. **Very Complex Diagrams**: May have rendering performance issues

---

## 🚀 Future Enhancements

- [ ] PNG export functionality
- [ ] Mobile responsive redesign
- [ ] Multiple canvas tabs
- [ ] Undo/Redo functionality
- [ ] Diagram templates
- [ ] Custom theme builder
- [ ] Collaborative editing
- [ ] Dark/Light mode toggle
- [ ] Keyboard shortcuts guide
- [ ] Accessibility improvements (WCAG)

---

## 📺 Screenshots & Visual Guide

### Top Bar
```
┌─────────────────────────────────────────────────────┐
│ ✨ JellyFlow  [Upload JSON] [Generate ▶]  ✓ Complete │
└─────────────────────────────────────────────────────┘
```

### Split View Example
```
┌─────────────────────┬──────────────────────┐
│ JSON Input          │ Flowchart Output     │
│                     │                      │
│ {                   │    ┌─────────────┐   │
│   "name": "...",    │    │   Start     │   │
│   "age": 30         │    └──────┬──────┘   │
│ }                   │           │          │
│                     │    ┌──────▼──────┐   │
│ [Scroll to see...]  │    │  Process    │   │
│                     │    └──────┬──────┘   │
│                     │           │          │
│                     │    ┌──────▼──────┐   │
│                     │    │   Output    │   │
│                     │    └─────────────┘   │
└─────────────────────┴──────────────────────┘
```

---

## 💡 Tips & Tricks

1. **Use Monaco Editor Features**:
   - Press `Ctrl+/` to toggle comments
   - Press `Ctrl+Shift+P` for command palette
   - Type to get autocomplete suggestions

2. **Keyboard Shortcuts** (in editor):
   - `Ctrl+Z` - Undo
   - `Ctrl+Y` - Redo
   - `Ctrl+F` - Find
   - `Ctrl+H` - Find and Replace
   - `Alt+Shift+F` - Format Document

3. **Zoom Tips**:
   - Use Mouse Wheel for smooth zoom
   - Double-click FABs for quick actions
   - Reset zoom before exporting diagrams

4. **Best Practices**:
   - Keep JSON files under 500KB
   - Limit nesting depth to ~10 levels for clarity
   - Use meaningful property names
   - Test with simple JSON first

---

## 🆘 Troubleshooting

### Issue: "Invalid JSON format"
**Solution**: Check JSON syntax - ensure quotes are balanced, commas correct

### Issue: Diagram shows "Failed to render"
**Solution**: Switch to Code View to see raw Mermaid syntax and identify issues

### Issue: Panes won't resize
**Solution**: Click and hold the divider line, drag with mouse down

### Issue: Loading animation won't stop
**Solution**: Refresh the page or check backend server is running

### Issue: Copy button doesn't work
**Solution**: Ensure JavaScript popups aren't blocked in browser settings

---

**Last Updated**: April 15, 2026
**Status**: Complete & Production Ready ✓
