/**
 * Spider enemy – sprite sheet by SpinachChicken (CC0) https://opengameart.org/content/2d-spider-animated
 * Sheet is 51x20 with 4 horizontal frames; we clip to one frame and slide the sheet for walk animation.
 */
import spiderImg from './spider.png'

export default function EnemySpider({ angle = 0 }) {
  return (
    <div
      className="enemy-spider"
      style={{ '--angle': `${angle}deg` }}
      aria-hidden
    >
      <div className="enemy-spider-sheet">
        <img src={spiderImg} alt="" />
      </div>
    </div>
  )
}
