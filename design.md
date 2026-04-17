#Project Overview

CozyBoard is a lightweight, web-based score-keeping application designed to replace pen and paper during board game nights. The app focuses on ease of use, a "warm and cozy" aesthetic, and a clear visual hierarchy to ensure players can focus on the game rather than the math.

## Target Audience

Game Setup:
- Board game enthusiasts.
- Families and friends looking for a quick, digital way to track scores.
- Users who prefer a tactile, visually intuitive interface over complex spreadsheets.

## Functional Requirements

Game Naming: Users must be able to input a custom name for the current gaming session.
Player Management:
    - Add players (Minimum: 1, Maximum: 6).
    - Set custom names for each player.
Avatar Selection: Users can choose from a curated set of emojis or image icons to represent each player.
    - Icons should be displayed next to the player's name     throughout the session.

Scoring Mechanism

Real-time Adjustment: Each player card features a prominent score display.
Controls:
- Increment (+): A green button located to the right of the score.
- Decrement (-): A red button located to the left of the score.

Submission & Ranking
- Submit Action: A global "Submit" button becomes active once scores are entered.
- Ranking Logic: Upon clicking Submit, the application calculates the totals and displays a ranked list of players (from highest to lowest score).

## Technologies

HTML
- Layout: The score must be centered between the two control buttons for maximum readability.

CSS
- Color Palette (Warm & Cozy)

##Technical Constraints & Considerations

- Responsive Design: The app must be mobile-first, as most users will use smartphones at the gaming table.
- Local Persistence: (Optional/Future) Consider using localStorage so scores aren't lost if the browser refreshes.
- Accessibility: Ensure button sizes are large enough for "fat-finger" tapping (minimum 44x44px).