# OMSCSync DFD — Alignment Rules & Style Guide

**Reference File:** `docs/diagrams/dfd-0-1-2-styled.drawio`
**Purpose:** Canonical styling conventions for all OMSCSync Data Flow Diagrams. Any new or modified DFD must conform to these rules.

---

## 1. Global Settings

| Property | Value | Notes |
|----------|-------|-------|
| Canvas Background | `#FFFFFF` | Pure white |
| Page Dimensions | 1400×900 (L0, L2) / 1654×1050 (L1) | Adjust as needed, maintain proportions |
| Grid | Disabled (`grid="0"`, `gridSize="10"`) | Snap-to-grid off |
| Font Family | System default (Helvetica/Arial) | draw.io default |

---

## 2. Color Palette

All colors are **solid fills only** — no gradients, no transparency.

| Role | Fill Color | Stroke Color | Font Color |
|------|-----------|-------------|------------|
| **External Entity** | `#D4EDDA` (light green) | `#5A9E6F` | `#1B2A4A` (dark navy) |
| **Process (L1)** | `#F5C842` (yellow) | `#E6A817` | `#1B2A4A` |
| **Sub-Process (L2)** | `#d5e8d4` (pale green) | `#82b366` | `#1B2A4A` |
| **Central Process (L0)** | `#b0e3e6` (teal) | `#0e8088` | `#1B2A4A` |
| **Data Store (Cylinder)** | `#AED6F1` (light blue) | `#2E86C1` | `#1B2A4A` |
| **Section Border** | `none` | `#888888` (gray) | — |
| **Flow Arrow (standard)** | — | `#333333` (dark gray) | `#333333` |
| **Flow Arrow (store/audit)** | — | `#888888` (light gray) | — |
| **Legend / Misc Text** | — | — | `#1B2A4A` |
| **Dashed Border Section** | `none` | `#888888` | — |

---

## 3. Shape Rules

### 3.1 Section Borders
```
rounded=1
arcSize=2
fillColor=none
strokeColor=#888888
dashed=1
dashPattern=6 4
strokeWidth=1
```
- Encloses the entire diagram content per level
- Placed at a margin of ~24-33px from diagram edges

### 3.2 External Entities (Green Rectangle)
```
rounded=1
arcSize=8
whiteSpace=wrap
html=1
fillColor=#D4EDDA
strokeColor=#5A9E6F
fontColor=#1B2A4A
fontSize=11
fontStyle=0
align=center
```
- **L0 (Context):** Detailed entity boxes — list specific data items inside (e.g., "View profile", "View records")
- **L1 (Decomposition):** Simplified entity boxes — just the label, no detail list
- **Sizing:** Minimum 130×60, up to 232×210 for detailed L0 entities

### 3.3 L0 Central Process (Teal)
```
rounded=1
arcSize=10
whiteSpace=wrap
html=1
fillColor=#b0e3e6
strokeColor=#0e8088
fontSize=13
fontStyle=0
align=center
```
- Single central process representing the whole system
- Bold title + multi-line subtitle description

### 3.4 L1 Processes (Yellow Rounded Rectangle)
```
rounded=1
arcSize=8
whiteSpace=wrap
html=1
fillColor=#F5C842
strokeColor=#E6A817
fontColor=#1B2A4A
fontSize=10
fontStyle=0
```
- Numbered label format: **1.0** (bold), then name, then description
- Standard size: 160×120 (narrower modules: 130×120)
- Uniform height across all processes
- Unidirectional arrows connect processes in sequence: 1.0 → 2.0 → 3.0 → ...

### 3.5 L2 Sub-Processes (Pale Green)
```
rounded=1
arcSize=8
whiteSpace=wrap
html=1
fillColor=#d5e8d4
strokeColor=#82b366
fontSize=10
```
- Used for decomposition of a single L1 process
- Sub-sub numbering: 3.1, 3.2, 3.3
- Size: 160×110

### 3.6 Data Stores (Blue Cylinder)
```
shape=mxgraph.flowchart.database
fillColor=#AED6F1
strokeColor=#2E86C1
fontColor=#1B2A4A
fontSize=9
fontStyle=1 (italic)
whiteSpace=wrap
```
- **Label format:** `D1` (bold, name on new line), `DATABASE` in caps
- Standard size: 120×60 (L1), 130×70 (L2)
- Aligned in a single horizontal row below processes on L1

### 3.7 External Flow Labels (Dashed Box)
```
text
html=1
fontSize=10
fontColor=#1B2A4A
align=center (or left)
verticalAlign=middle
dashed=1
dashPattern=12 12
```
- Used on L2 to mark inputs entering and outputs leaving the sub-process boundary
- Unfilled border only (no fillColor)

---

## 4. Arrow & Flow Rules

### 4.1 Inter-Process Flows (L1)
```
edgeStyle=orthogonalEdgeStyle
html=1
strokeColor=#333333
```
- Solid dark gray
- Orthogonal routing (right-angle turns only)
- Unlabeled by default — the pipeline order is self-evident

### 4.2 Entity-to-Process Flows (L0)
```
edgeStyle=orthogonalEdgeStyle
html=1
strokeColor=#333333
fontSize=10
fontColor=#333333
align=center
```
- Always labeled with the data being exchanged
- Two flows per entity pair (one inbound, one outbound) where applicable

### 4.3 Process-to-Process Flows (L2)
```
edgeStyle=orthogonalEdgeStyle
html=1
strokeColor=#333333
```
- Same solid dark gray as L1 inter-process
- Sequential left-to-right flow

### 4.4 Store Read/Write Flows (Dashed)
```
edgeStyle=orthogonalEdgeStyle
html=1
strokeColor=#888888
dashed=1
dashPattern=4 3
endArrow=open
endFill=0
```
- **Light gray dashed** lines
- Arrow style: open arrowhead (open end)
- Used for all data store interactions
- Bidirectional where needed (e.g., Rule Matching reads and writes D3)

### 4.5 External Flow Arrows (L2)
```
edgeStyle=orthogonalEdgeStyle
html=1
strokeColor=#333333
```
- Solid dark gray
- Connects dashed external label boxes to sub-processes

---

## 5. Entity Icon Convention

**L0 only** — Entities may include Azure user icons:
```
shape=mxgraph.azure.user
fillColor=#00BEF2
strokeColor=none
verticalLabelPosition=bottom
html=1
verticalAlign=top
align=center
```
- Icon size: 47.5×50
- Positioned near the entity box upper-left
- ❌ Do NOT use emoji icons anywhere

---

## 6. Typography Rules

| Element | Size | Style | Alignment |
|---------|------|-------|-----------|
| Entity title (L0) | 11px | Bold | Center |
| Entity body (L0) | 11px | Normal | Left |
| Entity title (L1) | 11px | Bold | Center |
| Process title | 10px | **Bold for number** | Center |
| Process body | 10px | Normal | Center |
| Data store label | 9px | Italic bold | Center |
| Flow labels (L0) | 10px | Normal | Center |
| Sub-process body (L2) | 10px | Normal | Center |
| External flow label (L2) | 10-11px | Normal | Center / Left |

---

## 7. Page-Level Conventions

### L0 — Context Diagram
- **Single central process** (teal) representing the entire system
- **External entities** around the system boundary (green boxes)
- **Detailed entity descriptions** — list specific data interactions inside each box
- **Labeled flows** — every arrow has a description of the data being exchanged
- Left side = primary data providers, Right side = data consumers

### L1 — Decomposition
- **Simplified entity boxes** — just name, no detail list
- **Processes in a horizontal row** — sequential left-to-right pipeline (1.0 → 2.0 → ...)
- **Data stores in a horizontal row** below processes
- **Inter-process arrows** — solid dark gray, orthogonal, unlabeled
- **Store connections** — dashed light gray, open arrowhead
- **No cross-store arrows** — stores connect only to processes, never to each other

### L2 — Detailed Process Decomposition
- Deep dive into **one specific L1 process** (e.g., Process 3.0 Validation)
- **Sub-processes** in pale green (not yellow)
- **External label boxes** (dashed border) mark inputs entering and outputs leaving the scope
- **Data stores** relevant to this sub-process only
- **Sequential flow** through sub-processes (e.g., 3.1 → 3.2 → 3.3)

---

## 8. Anti-Patterns (What NOT to Do)

| ❌ Anti-Pattern | ✅ Correct |
|----------------|-----------|
| Gradient fills on any shape | Solid flat colors only |
| Emoji icons (👤, 📊, etc.) | Use Azure user icons or plain text |
| Circles/ellipses for processes | Rounded rectangles (arcSize=8) |
| Arrows crossing section borders | All elements inside the dashed border |
| Multi-colored flow arrows | Gray (`#333333` solid or `#888888` dashed) |
| Data stores as rectangles | Blue cylinder (`mxgraph.flowchart.database`) |
| Processes in any color other than yellow (L1) | `#F5C842` for all L1 processes |
| Entities in any color other than green | `#D4EDDA` for all external entities |
| Text outside the color palette | Use only `#1B2A4A` for text |
| Merged/label-less arrows between processes | Unlabeled solid gray (sequence is implicit) |
| Dotted or special dash patterns | Only `6 4` (borders) or `4 3` (store flows) or `12 12` (L2 labels) |

---

## 9. Quick Reference — Style Copy Templates

### L1 Process
```
rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#F5C842;
strokeColor=#E6A817;fontColor=#1B2A4A;fontSize=10;fontStyle=0;
```

### External Entity
```
rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#D4EDDA;
strokeColor=#5A9E6F;fontColor=#1B2A4A;fontSize=11;fontStyle=0;
```

### Data Store (Cylinder)
```
shape=mxgraph.flowchart.database;fillColor=#AED6F1;
strokeColor=#2E86C1;fontColor=#1B2A4A;fontSize=9;fontStyle=1;
whiteSpace=wrap;
```

### Section Border
```
rounded=1;arcSize=2;fillColor=none;strokeColor=#888888;
dashed=1;dashPattern=6 4;strokeWidth=1;
```

### Solid Flow Arrow
```
edgeStyle=orthogonalEdgeStyle;html=1;strokeColor=#333333;
```

### Dashed Store Flow Arrow
```
edgeStyle=orthogonalEdgeStyle;html=1;strokeColor=#888888;
dashed=1;dashPattern=4 3;endArrow=open;endFill=0;
```

### L0 Central Process
```
rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=#b0e3e6;
strokeColor=#0e8088;fontSize=13;fontStyle=0;
```

### Azure User Icon
```
shape=mxgraph.azure.user;fillColor=#00BEF2;strokeColor=none;
verticalLabelPosition=bottom;verticalAlign=top;align=center;
```

---

> **Rule:** Any `.drawio` file created or modified for OMSCSync DFDs MUST follow these alignment rules. Use the reference file `dfd-0-1-2-styled.drawio` as the canonical implementation. If a new element type is needed, open an issue to extend this guide.
