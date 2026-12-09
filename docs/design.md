# Interface principles

Keep product UI functional and quiet. No decorative eyebrow text, design jargon, promotional badges, unnecessary onboarding, or slogans inside the workspace. Use direct labels, contextual actions, visible focus, and modest contrast. Keep the brand slogan for public-facing materials. The current renewal mark is a contemporary design, not an authenticated historical rune. Name and symbol clearance remain pending.

## Interaction motion

Use physical continuity rather than decorative animation. World and section entry: 560ms, opacity and 14–18px vertical movement. Dialog entry: 620ms, 24px and scale .96 to 1; exit: 380ms. Search overlay: 580ms, descending 18px. Drag: direct pointer tracking, lifted copy, subdued placeholder, 480ms layout displacement and 560ms settling. Keep navigation and page heading stable when switching sections. CSS transitions and Web Animations respect reduced motion. No animation gates essential domain logic.

The reorder action validates an exact permutation of existing IDs; it persists only on drop or keyboard reorder, not during pointer movement. Escape and pointer cancellation restore the original order.
