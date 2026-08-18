# 🪼 The Jelly Aesthetic - Complete Visual Guide

## What is the Jelly Aesthetic?

The Jelly Aesthetic is a modern design philosophy that combines:
- **Fluid, organic shapes** (hence "jelly")
- **Glassmorphism effects** (translucent, frosted glass panels)
- **Bio-luminescent colors** (neon, glowing accents)
- **Smooth, bouncy animations** (elastic easing)
- **Dark theme minimalism** (deep navy backgrounds)

---

## 🎨 Color Palette Reference

### Primary Colors
```
Neon Cyan       #00d4ff    rgb(0, 212, 255)      Main accent color
Electric Purple #d946ef    rgb(217, 70, 239)     Secondary accent
Vibrant Green   #10b981    rgb(16, 185, 129)     Success state
Neon Pink       #ec4899    rgb(236, 72, 153)     Connectors & edges
```

### Background Colors
```
Dark Navy       #0f172a    rgb(15, 23, 42)       Primary background
Darker Blue     #0a0e27    rgb(10, 14, 39)       Secondary background
```

### Text Colors
```
Primary White   #f1f5f9    rgb(241, 245, 249)    Main text
Secondary Gray  #cbd5e1    rgb(203, 213, 225)    Secondary text
Muted Gray      #94a3b8    rgb(148, 163, 184)    Disabled text
```

---

## 🏗️ Layout Breakdown

### Visual Layout Map
```
╔══════════════════════════════════════════════════════════╗
║                    TOP NAVIGATION BAR                    ║
║  [Logo] [Upload] [Generate ▶]     [Status Badge] [Gear] ║
╠═══════════════════════╦════════════════════════════════╣
║                       ║                                  ║
║   JSON EDITOR PANE   ║   CANVAS PANE                   ║
║  (Monaco Editor)     ║   (Mermaid Diagram)             ║
║                      ║                                  ║
║  Line numbers        ║   ➕ [Zoom Controls]            ║
║  Syntax highlight    ║   ⊙ [Reset]                    ║
║  Auto format         ║   ➖                            ║
║  Error linting       ║                                  ║
║                      ║   [Toggle] [Copy] [Export]     ║
║  [Scrollable]        ║                                  ║
║                      ║                                  ║
║                      ║   [Canvas Content]              ║
║                      ║                                  ║
╠═══════════════════════╩════════════════════════════════╣
║               DRAG OVERLAY (when files hover)           ║
║              ✨ Drop JSON file here ✨                 ║
╚══════════════════════════════════════════════════════════╝

[←→ Draggable divider between panes]
```

---

## 🎬 Animation Library

### 1. Jelly Pulse
**Purpose**: Loading indicators, button hovers, status badges
```
Starting state:  scale(1)   opacity(0.8)
Peak:            scale(1.1) opacity(1)
Duration:        1.5s
Easing:          ease-in-out
Loop:            Infinite
```

Visual effect: Element bounces up/down slightly, pulsing like a jellyfish

### 2. Breathing Motion
**Purpose**: Jelly shape loading animation (3 dots)
```
Starting state:  scaleY(1)
Peak:            scaleY(1.2)
Duration:        2s
Movement:        Vertical bounce -15px up, return
Loop:            Infinite, staggered per dot
```

Visual effect: Three dots bounce in wave pattern, like breathing

### 3. Float Up
**Purpose**: Drag zone icons, particle effects
```
Starting state:  translateY(0) opacity(1)
End:             translateY(-20px) opacity(0)
Duration:        3s
```

Visual effect: Icons/particles float upward, fading

### 4. Glow Pulse
**Purpose**: Focus states, hover effects on buttons
```
Box-shadow expansion from 0 to 20px
Color:           Cyan or Purple (context-dependent)
Duration:        0.6s
```

Visual effect: Soft halo expands around element

### 5. Smooth Transitions
**Purpose**: All interactive elements
```
Duration:        0.3s
Easing:          cubic-bezier(0.34, 1.56, 0.64, 1)
```

Effect: Bouncy, elastic feel - responsive & delightful

---

## 🧩 Component Library

### Glass Panel
```css
background: rgba(30, 41, 59, 0.5);
backdrop-filter: blur(10px);
border: 1px solid rgba(148, 163, 184, 0.1);
border-radius: 12px;
```
**Usage**: Card backgrounds, containers, panels

### Glass Button
```css
background: rgba(0, 212, 255, 0.1);
border: 1px solid rgba(0, 212, 255, 0.3);
color: #00d4ff;
border-radius: 8px;
```
**Usage**: Primary actions, interactive elements
**Hover**: Glow effect, scale(1.02), brighter text

### Button (Danger)
```css
background: rgba(239, 68, 68, 0.1);
border: 1px solid rgba(239, 68, 68, 0.3);
color: #ef4444;
```
**Usage**: Delete, warning actions
**Hover**: Red glow effect

### FAB (Floating Action Button)
```css
width: 44px;
height: 44px;
border-radius: 50%;
background: linear-gradient(135deg, #00d4ff, #d946ef);
display: flex;
align-items: center;
justify-content: center;
cursor: pointer;
```
**Usage**: Zoom controls, quick actions
**Position**: Bottom-right corner
**Hover**: Scale(1.1), glow effect

### Status Badge
```css
Self-adjusting colors based on status:
  idle:       Hidden or gray
  pending:    #fbbf24 (amber)
  processing: #3b82f6 (blue)
  complete:   #10b981 (green)
  failed:     #ef4444 (red)
```

---

## 🎓 Interaction Patterns

### Drag & Drop
1. User drags JSON file over any part of page
2. **Visual feedback**: Screen background darkens slightly, blur overlay appears
3. **Drop zone appears**: Pulsing cyan halo with "Drop JSON file here" message
4. **On drop**: File validates, loads into editor, animation clears
5. **Error state**: Red error message if file invalid

### Split Pane Resizing
1. User hovers over center divider line
2. **Visual feedback**: Line glows cyan, cursor changes to col-resize
3. User clicks and drags left/right
4. **Real-time update**: Panes resize smoothly, no lag
5. **Bounds**: Min 20% left, Min 20% right (80% max each)

### Column Toggle (Diagram ↔ Code)
1. User clicks toggle switch in canvas toolbar
2. **Animation sequence**:
   - Current view fades out (opacity: 1 → 0, 0.3s)
   - Divider scale compresses briefly
   - New view fades in (opacity: 0 → 1, 0.3s)
3. **Smooth transition**: No jarring visibility changes
4. **Icons rotate**: Toggle switch icon rotates smoothly

### Loading State
1. User clicks "Generate" button
2. **Status badge**: Changes to "Processing..." (animated)
3. **Canvas area**: Transitions to loading state
4. **Animation**: Three dots bounce in jelly pattern, breathing
5. **Text**: "AI is parsing your JSON..."
6. **Real-time polling**: Checks every 500ms; transitions when complete

---

## 🎯 User Flow Visualization

### Complete User Journey

```
START
  ↓
┌─────────────────────────────────────┐
│ 1. Open Application                 │
│    - See empty editor pane          │
│    - See canvas with placeholder    │
│    - Status badge hidden (idle)     │
└──────────────┬──────────────────────┘
               ↓
┌──────────────────────────────────────┐
│ 2. Input JSON (3 options)            │
│    a) Type directly in editor        │
│    b) Click "Upload JSON" button     │
│    c) Drag & drop file anywhere     │
└──────────────┬──────────────────────┘
               ↓
┌──────────────────────────────────────┐
│ 3. Generate Flowchart               │
│    - Click "Generate" button         │
│    - See loading animation (jelly)  │
│    - Status: "Processing..."        │
└──────────────┬──────────────────────┘
               ↓
            [WAIT ~2-5s]
               ↓
┌──────────────────────────────────────┐
│ 4. View Result                       │
│    - Diagram renders in canvas       │
│    - Status: "✓ Complete"           │
│    - FAB controls appear             │
└──────────────┬──────────────────────┘
               ↓
    ┌──────────┴──────────┐
    ↓                     ↓
┌─────────┐         ┌──────────┐
│ 5a. Zoom/Pan      │ 5b. Edit  │
│  - Use FABs       │  - Toggle │
│  - Mouse wheel    │    Code   │
│  - Click & drag   │  - Modify │
│    (pan)          │  - Auto   │
└─────────┘         │    render │
                    └──────────┘
    ↓                    ↓
┌──────────────────────────────────────┐
│ 6. Export Code                       │
│    - Click "Copy Code" button        │
│    - Copied to clipboard             │
│    - Notification: "✓ Copied!"      │
└──────────────┬──────────────────────┘
               ↓
    ┌──────────┴──────────┐
    ↓                     ↓
┌────────────┐      ┌──────────┐
│ Continue   │      │ New Input │
│ Editing    │      │ Reset     │
└────────────┘      └──────────┘
```

---

## 🎨 Color Application Examples

### JSON Editor (Left Pane)
```
Background:     #0f172a (dark navy)
Text:           #f1f5f9 (light)
Syntax:
  - Strings:    #10b981 (green)
  - Numbers:    #60a5fa (blue)
  - Keys:       #00d4ff (cyan)
  - Brackets:   #94a3b8 (gray)
Border:         1px solid rgba(0, 212, 255, 0.2) (cyan)
```

### Mermaid Diagram (Right Pane)
```
Start/End nodes:       Cyan (#00d4ff) fill
Process nodes:         Purple (#d946ef) fill
Decision nodes:        Green (#10b981) fill
Connection lines:      Pink (#ec4899) stroke
Text:                  Light (#f1f5f9)
Background:            Transparent (canvas shows through)
```

### Status Badge States
```
Processing:  
  Badge Color:   #fbbf24 (amber)
  Text:          "⏳ Processing..."
  Animation:     Spin for ~500ms intervals
  
Complete:
  Badge Color:   #10b981 (green)
  Text:          "✓ Complete"
  Icon:          Animated checkmark
  
Failed:
  Badge Color:   #ef4444 (red)
  Text:          "✗ Failed"
  Icon:          Animated X mark
```

---

## 🔍 Detailed Component Breakdown

### Top Navigation Bar
- **Height**: 56px
- **Background**: rgba(30, 41, 59, 0.5) - Glass panel effect
- **Backdrop blur**: 10px
- **Elements**:
  - Logo/Title (✨ JellyFlow) - Cyan color, 18px font
  - Upload button - Glass button style, cyan accent
  - Generate button - Glass button with arrow icon
  - Status badge - Context-colored, 12px font
  - Settings icon - Muted gray, hover to cyan

### Monaco Editor (Left Pane)
- **Font**: Fira Code, 13px
- **Theme**: vs-dark (VS Code dark theme)
- **Minimap**: Enabled on right side of editor
- **Line width indicator**: At 80 characters
- **Gutter background**: Darker blue (#0a0e27)
- **Selection color**: Cyan with transparency
- **Cursor**: Blinking thin line, cyan

### Mermaid Canvas (Right Pane)
- **Background**: Transparent (shows glass background)
- **Padding**: 16px all sides
- **Diagram container**: Centered using SVG viewBox
- **Node styling**: Glassmorphic with colored borders
- **Animation**: Smooth rendering, no flicker

### Draggable Divider
- **Width**: 2px
- **Color**: linear-gradient(180deg, #00d4ff, #d946ef)
- **Hover**: Width expands to 4px, adds glow
- **Cursor**: col-resize
- **Shadow**: Glow effect on mouseover

### FAB Zoom Controls
```
┌─────────┐  ┌─────────┐  ┌─────────┐
│    ➕    │  │    ⊙     │  │    ➖    │
│ Zoom In │  │  Reset   │  │Zoom Out │
└─────────┘  └─────────┘  └─────────┘

Position: Bottom-right, 16px from edge
Spacing: 12px between buttons
Hover: All scale(1.1), then return to normal on click
```

---

## 🚀 Performance Considerations

### Animation Performance
- All animations use CSS transforms and opacity (GPU-accelerated)
- No JavaScript-based positioning (no jank)
- 60fps target on modern hardware
- Fallback to simpler animations on low-end devices

### Glassmorphism Performance
- backdrop-filter can be expensive on large viewports
- Limited to specific elements (panels, buttons)
- Graceful degradation: removes blur on low-power devices
- Hardware acceleration via will-change hints

### Large Diagram Rendering
- Mermaid renders to SVG (scalable)
- Lazy loading of assets
- Zoom/pan uses CSS transforms (no re-render)
- Caching of rendered diagrams

---

## 📐 Responsive Behavior

### Desktop (1200px+)
- Full split-pane layout (50/50 default)
- All animations at full quality
- Hover states fully functional
- FABs in floating positions

### Tablet (768px - 1200px)
- Adjusted spacing
- Smaller button sizes
- Touch-friendly hit targets (44px minimum)
- Zoom at 80% (smaller UI)

### Mobile (<768px)
- Not optimized (recommend desktop)
- Stacked layout (future enhancement)
- Touch events only (no hover)
- Simplified animations

---

## 💡 Design Principles

### 1. **Clarity Over Novelty**
All animations serve a purpose:
- Loading animation communicates processing
- Smooth transitions prevent disorientation
- Color coding indicates status

### 2. **Dark First**
Dark background reduces eye strain:
- Bio-luminescent colors pop against dark
- Better for extended use
- Reduces energy consumption on OLED

### 3. **Glassmorphism With Purpose**
Translucent panels create depth:
- Visual hierarchy through layering
- Beautiful aesthetics
- Maintained readability

### 4. **Micro-interactions Delight**
Small, thoughtful touches:
- Button presses have tactile feedback
- Loading states are engaging, not boring
- Hover states guide user interaction

### 5. **Accessibility First**
Despite visual flair:
- Sufficient color contrast (WCAG AA+)
- Clear focus indicators
- Keyboard navigation throughout
- Reduced motion support (prefers-reduced-motion)

---

## 🎬 CSS Keyframes Reference

```css
@keyframes jelly-pulse {
  0% { scale: 1; opacity: 0.8; }
  50% { scale: 1.1; opacity: 1; }
  100% { scale: 1; opacity: 0.8; }
}

@keyframes breathing {
  0% { scaleY: 1; }
  50% { scaleY: 1.2; }
  100% { scaleY: 1; }
}

@keyframes float-up {
  0% { transform: translateY(0); opacity: 1; }
  100% { transform: translateY(-20px); opacity: 0; }
}

@keyframes glow-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(0, 212, 255, 0.7); }
  50% { box-shadow: 0 0 0 20px rgba(0, 212, 255, 0); }
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
```

---

## 📱 Accessibility Features

- **High Contrast**: All text ≥ 7:1 contrast ratio
- **Focus Visible**: Clear focus rings on all interactive elements
- **Keyboard Navigation**: Full support for Tab, Enter, Arrow keys
- **Reduced Motion**: Respects prefers-reduced-motion media query
- **Screen Reader**: Proper ARIA labels on all components
- **Color Not Sole Indicator**: Status uses icons + colors

---

**Design Status**: Complete & Deployed ✓
**Last Updated**: Current session
**Aesthetic**: The Jelly Aesthetic - Modern, Fluid, Bio-Luminescent
