const { ExtrudeGeometry, Shape, Path } = require('three');

function polygon(points, shape = new Shape()) {
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  return shape;
}

function telegram() {
  const s = new Shape();
  s.moveTo(5,45);
  s.quadraticCurveTo(45,27,89,10);
  s.bezierCurveTo(96,7,99,10,98,17);
  s.quadraticCurveTo(95,42,87,84);
  s.quadraticCurveTo(85,94,77,90);
  s.lineTo(43,67);
  s.quadraticCurveTo(37,63,42,58);
  s.lineTo(76,28);
  s.quadraticCurveTo(79,24,74,27);
  s.lineTo(34,53);
  s.quadraticCurveTo(29,57,22,55);
  s.lineTo(6,50);
  s.quadraticCurveTo(0,48,5,45);
  s.closePath();
  return s;
}

function note() {
  const s = new Shape();
  s.moveTo(49, 1);
  s.lineTo(66, 1);
  s.bezierCurveTo(67, 16, 76, 24, 90, 25);
  s.lineTo(90, 42);
  s.bezierCurveTo(81, 42, 72, 39, 66, 34);
  s.lineTo(66, 68);
  s.bezierCurveTo(66, 86, 53, 99, 35, 99);
  s.bezierCurveTo(17, 99, 4, 85, 4, 68);
  s.bezierCurveTo(4, 49, 19, 35, 40, 37);
  s.lineTo(40, 55);
  s.bezierCurveTo(29, 52, 21.5, 59, 21.5, 68);
  s.bezierCurveTo(21.5, 86, 49, 86, 49, 68);
  s.closePath();
  return s;
}

function square() {
  const s = polygon([[0,0],[90,0],[90,90],[0,90]]);
  s.holes.push(polygon([[32,32],[58,32],[58,58],[32,58]], new Path()));
  return s;
}

function model(parts) {
  const packed = [];
  const indices = [];
  const seen = new Map();
  for (const { shape, depth, bevel, scale, center } of parts) {
    const geometry = new ExtrudeGeometry(shape, {
      curveSegments: 9, depth, bevelSegments: 3, bevelThickness: bevel, bevelSize: bevel
    });
    geometry.translate(-center[0], -center[1], -depth / 2);
    geometry.rotateX(Math.PI);
    geometry.scale(scale, scale, scale);
    const { position, normal } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const vertex = [position.getX(i),position.getY(i),position.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i)];
      const values = vertex.map(n => Math.round(n * 32767));
      const key = values.join(',');
      if (!seen.has(key)) {
        seen.set(key, packed.length / 6);
        packed.push(...values);
      }
      indices.push(seen.get(key));
    }
  }
  // Signed normalized 16-bit positions/normals followed by unsigned triangle indices.
  const words = new Uint16Array([packed.length, indices.length, ...packed, ...indices]);
  return Buffer.from(words.buffer);
}

module.exports = function buildModels() {
  return Buffer.concat([
    model([{shape:telegram(),depth:12,bevel:1.05,scale:.01125,center:[53,50]}]),
    model([{shape:note(),depth:14,bevel:1.25,scale:.0101,center:[47,50]}]),
    model([{shape:square(),depth:16,bevel:1.25,scale:.01015,center:[45,45]}]),
    model([{
      shape:polygon([[229,20],[229,116],[129,288],[329,288],[258,168],[236,206],[274,206],
        [189,279],[220,226],[181,226],[264.5,82],[411,335],[47,335]]),
      depth:43,bevel:2.45,scale:.0031,center:[229,194]
    }])
  ]);
};
