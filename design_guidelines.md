# Design Guidelines: Contract Management PWA

## Design Approach
**System-Based Design**: Drawing from Material Design and modern productivity tools (Linear, Notion, Asana) to create a professional, data-dense interface optimized for business workflows. Emphasis on clarity, hierarchy, and mobile-first efficiency.

---

## Typography System

**Font Stack**: 
- Primary: 'Inter' (Google Fonts) - Clean, professional, excellent readability at small sizes
- Monospace: 'JetBrains Mono' - For contract IDs, NIP numbers, technical data

**Type Scale** (Mobile First):
- Display: text-2xl md:text-4xl, font-bold - Dashboard headers
- H1: text-xl md:text-3xl, font-semibold - Page titles
- H2: text-lg md:text-2xl, font-semibold - Section headers
- H3: text-base md:text-xl, font-medium - Card titles, form sections
- Body: text-sm md:text-base, font-normal - Primary content
- Small: text-xs md:text-sm, font-normal - Meta info, timestamps, helper text
- Label: text-xs md:text-sm, font-medium, uppercase tracking-wide - Form labels, status badges

---

## Layout & Spacing System

**Spacing Primitives**: Use Tailwind units of **2, 4, 6, 8, 12, 16**
- Micro spacing (between related items): p-2, gap-2
- Standard spacing (component padding): p-4, gap-4  
- Section spacing (card/panel padding): p-6, md:p-8
- Large spacing (page sections): py-12, md:py-16

**Layout Structure**:
- Container: max-w-7xl mx-auto px-4 md:px-6
- Mobile navigation: Fixed bottom nav (h-16) with 4-5 primary actions
- Desktop: Sidebar (w-64) + main content area
- Forms: max-w-2xl for optimal readability

---

## Component Library

### Navigation
**Mobile Bottom Nav** (Primary):
- Fixed bottom bar with 4 icons: Dashboard, Contracts, Clients, Profile
- Active state with icon fill and subtle indicator line
- Height: h-16, icons: w-6 h-6

**Desktop Sidebar**:
- Collapsible left sidebar with company logo at top
- Module sections (Team/CRM/Planner) shown only if active_modules = true
- User profile dropdown at bottom

### Forms & Inputs
**Input Fields**:
- Height: h-12 (mobile), h-11 (desktop)
- Border: 2px solid, rounded-lg
- Focus: Ring effect (ring-2)
- Labels: Above input, text-xs font-medium
- Error states: Red border + helper text below

**Select/Dropdown**:
- Same height as inputs
- Chevron icon right-aligned
- For role selection: Disabled options for restricted roles

**SMTP Configuration Panel**:
- Card-based layout with 4 inputs (Host, Port, User, Password)
- Grid: grid-cols-1 md:grid-cols-2 gap-4
- Test connection button at bottom

### Document Editor (React-Quill)
**Container**: 
- Full-width card with toolbar sticky on scroll
- Min-height: min-h-[500px]
- Custom toolbar: Minimal icons in single row
- Custom context menu: Absolute positioned, rounded-lg shadow-xl
  - Three options vertically stacked
  - Each option: h-10, px-4, hover state
  - Icons left-aligned, text right

### Contract Generator
**Dynamic Form**:
- Generated fields in grid-cols-1 md:grid-cols-2
- Date inputs: Calendar icon, type="date"
- List variables: Custom select with comma-separated values
- Real-time preview panel: Split view on desktop (50/50), tabbed on mobile

### Signature Canvas
**Layout**:
- White canvas area: h-48 md:h-64, border-2 dashed
- Controls below: Clear + Save buttons side-by-side
- Saved signature: Displayed in rounded card at 200x100px

### Data Tables
**Contract/Client Lists**:
- Mobile: Card-based stack with key info visible
- Desktop: Full table with sortable columns
- Row height: h-14
- Sticky header on scroll
- Status badges: Inline, rounded-full px-3 py-1 text-xs font-medium

### Cards & Panels
**Standard Card**:
- rounded-xl, shadow-sm border
- Padding: p-6
- Header section: Flex justify-between items-center mb-4

**Stats Cards** (Dashboard):
- Grid: grid-cols-2 md:grid-cols-4
- Each card: Icon top-left, large number, small label

### Buttons
**Primary Action**: h-11, px-6, rounded-lg, font-medium
**Secondary**: Same size, outlined variant
**Icon-only**: w-10 h-10, rounded-full
**Destructive actions**: Consistent size, distinct treatment

### Status Indicators
**Contract Status**:
- DRAFT: Outlined badge
- SIGNED_DIGITAL: Filled badge with checkmark icon
- SIGNED_MANUAL: Filled badge with document icon
- Size: px-3 py-1, text-xs, rounded-full

### Modals & Overlays
**Modal Container**:
- max-w-lg on mobile, max-w-2xl on desktop
- rounded-t-2xl (mobile) or rounded-xl (desktop)
- Overlay: Semi-transparent backdrop
- Close: X icon top-right, w-8 h-8

---

## Module-Specific Layouts

### Dashboard (Home)
- Stats row at top: 4 metric cards
- Recent contracts table below
- Quick actions: Floating action button (mobile) or button group (desktop)

### Contracts Module
- Filter bar: Status dropdown + search (sticky)
- List/Grid toggle (desktop only)
- Each contract card: Client acronym, date, status, view/edit actions

### Clients Module
- Search + Add button in header
- Alphabetical grouping on desktop
- Card layout: Acronym badge left, info right, actions far right

### Profile/Settings
- Tabbed interface: Personal Info | SMTP Config | Company Settings (if Manager/Admin)
- Each tab: Single column form, max-w-2xl centered

---

## Responsive Breakpoints
- Mobile: < 768px (default)
- Tablet: md: 768px
- Desktop: lg: 1024px+

---

## Animations
**Minimal & Purposeful**:
- Page transitions: Fade-in only (duration-200)
- Dropdown menus: Slide-down (duration-150)
- Modal entry: Scale + fade (duration-200)
- NO scroll animations
- NO hover animations on form inputs
- Button states: Simple opacity change

---

## Accessibility
- All interactive elements: min-height h-11 (44px touch target)
- Form inputs: Associated labels, aria-describedby for errors
- Focus indicators: Consistent ring-2 treatment
- Skip to main content link
- ARIA labels on icon-only buttons