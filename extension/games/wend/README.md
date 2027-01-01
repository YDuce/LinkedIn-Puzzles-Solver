# Wend

Find the hidden words by drawing a line through their letters, until every letter is used.

**Where the answer comes from:** LinkedIn sends the hidden words with the letters, and `page-data.js` reads them
from the page. If they are missing or don't fit the board, the solver searches for them.

**How it searches:** it drops every word the board has no letters for, then finds each way to trace the rest. It
fills the cell with the fewest words through it first, and keeps the set with the most common words. If LinkedIn
refuses a word, it keeps the accepted ones and looks for others. `words.txt` is the word list.

**Speed test:** `node compare/wend.js` times other ways of finding the words on the real boards.

## Typing a board

Each row is a line of letters with `.` for a grey cell, and the last line is the word lengths. Copy from
`boards/wend/206.txt`. The boards other than 206 come from
[AWA Games' archive](https://awa.games/linkedin-games/wend/).
