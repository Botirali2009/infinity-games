import * as Phaser from "phaser";

/**
 * Phaser bosilgan obyektlarni ustma-ust tartibini kameraning chizish ro'yxatidan oladi, lekin konteyner ichidagi
 * obyektlar u ro'yxatda yo'q — ular "eng pastda" deb hisoblanadi. Natijada oyna (konteyner) ichidagi tugma
 * ba'zan orqadagi to'siq ostida qolib, bosilmay qolardi. Bu yerda tartib konteynerlar ichidagi o'rni bilan aniqlanadi.
 */
let done = false;
export function fixContainerInput() {
  if (done) return;
  done = true;
  const proto = Phaser.Input.InputPlugin.prototype as unknown as {
    sortGameObjects: (gos: Phaser.GameObjects.GameObject[], pointer: Phaser.Input.Pointer) => Phaser.GameObjects.GameObject[];
  };
  proto.sortGameObjects = function (gos, pointer) {
    if (gos.length < 2 || !pointer.camera) return gos;
    const list = pointer.camera.renderList;
    const key = (go: Phaser.GameObjects.GameObject) => {
      const path: number[] = [];
      let o = go;
      while (o.parentContainer) {
        path.unshift(o.parentContainer.getIndex(o));
        o = o.parentContainer;
      }
      path.unshift(Math.max(list.indexOf(o), 0));
      return path;
    };
    const keys = new Map(gos.map((g) => [g, key(g)]));
    return gos.sort((a, b) => {
      const ka = keys.get(a)!, kb = keys.get(b)!;
      for (let i = 0; i < Math.max(ka.length, kb.length); i++) {
        const x = ka[i] ?? -1, y = kb[i] ?? -1;
        if (x !== y) return y - x;
      }
      return 0;
    });
  };
}
