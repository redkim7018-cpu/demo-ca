export default class Item {
  constructor(id, title, img, description, count) {
    this.id = id;
    this.title = title;
    this.img = img;
    this.description = description;
    this.count = count;
  }
}

export const itemInfo =
{
  "needle": {
    "title": "바늘",
    "description": "작고 날카로운 바늘입니다. 물풍선을 터뜨릴 수 있습니다.",
    "img": "/public_assets/needle.png"
  },
  "shield": {
    "title": "실드",
    "description": "일정 시간 동안 무적이 됩니다.",
    "img": "/public_assets/shield.png"
  }
}