# Cypher Chess

3D chess for your phone, where the land gets in the way and your army remembers.

It plays by the normal rules of chess, with two twists:

- **The board has terrain.** You pick a territory, and some squares are blocked by sand, rock, forest, water, ice or lava. Nothing can land on them or slide through them. Knights can jump over.
- **Your pieces level up.** Every piece has a name. Pieces that survive a match gain levels, and captured ones drop one. Winning claims territory, and a strong army claims more.

Levels never change how a piece moves, so it's always a fair game of chess.

## Play it

It's a plain web page with nothing to build.

```bash
git clone https://github.com/jebjarrell1974-debug/cypher-chess.git
cd cypher-chess
python3 -m http.server 8000
```

Open <http://localhost:8000>, pick a territory and a bot (easy, medium or hard), and tap a piece to see where it can go. You need the internet, because the 3D library and fonts load from public sites. Your army is saved in your own browser.

## The six territories

| Territory | Land | Blocked by |
| --- | --- | --- |
| Ambersand Reach | Desert | Deep sand |
| Graycrown Pass | Mountain | Rock |
| Thornwood | Forest | Dense forest |
| Stillwater Delta | Wetland | Water |
| Whitefall | Arctic | Ice and snow |
| Cinder Maw | Volcano | Lava |

## How it's put together

| File | What it holds |
| --- | --- |
| `js/engine.js` | The chess rules and the bot, written from scratch |
| `js/army.js` | Levels and territory |
| `js/world.js` | The six boards |
| `js/scene.js` | Everything drawn in 3D, made from code with no image files |
| `js/game.js` | The match, the menus and saving |

To check the rules, run `node --test`. It counts every legal move from known positions and compares the totals with the published ones.

## Credits

- 3D: [three.js](https://threejs.org) (MIT)
- Fonts: Figtree and Rowdies, from Google Fonts (Open Font License)

## License

MIT. See [LICENSE](LICENSE).
