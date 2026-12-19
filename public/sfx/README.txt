SketchChess Custom Audio Pack
=============================

Drop your own .mp3, .wav, or .ogg sound files into this folder (public/sfx/)
and map each slot name in manifest.json.

Example manifest.json:
{
  "move": "move.mp3",
  "capture": "capture.wav",
  "check": "check.mp3",
  "checkmate": "checkmate.mp3",
  "finisher": "finisher.mp3",
  "castle": "castle.mp3",
  "promote": "promote.mp3",
  "win": "win.mp3",
  "lose": "lose.mp3",
  "draw": "draw.mp3",
  "brilliant": "brilliant.mp3",
  "blunder": "blunder.mp3",
  "click": "click.mp3"
}

Available slots:
- move       : Normal piece move
- capture    : Capture move
- check      : Check alert
- checkmate  : Checkmate end
- finisher   : Piece finisher cutscene/effect
- castle     : Castling move
- promote    : Pawn promotion
- win        : Game won
- lose       : Game lost
- draw       : Game drawn
- brilliant  : Brilliant move badge
- blunder    : Blunder move badge
- click      : UI button click

Priority order:
1) In-browser uploaded clip (Settings -> Custom SFX Pack, stored in IndexedDB)
2) Static file mapped in public/sfx/manifest.json
3) Clean warm acoustic fallback sound (built-in WebAudio)
