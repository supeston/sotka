const { ExtrudeGeometry, Shape, Path } = require('three');

function polygon(points, shape = new Shape()) {
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  return shape;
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
  for (const { shape, depth, bevel, scale, center, z = 0, slope = 0 } of parts) {
    const geometry = new ExtrudeGeometry(shape, {
      curveSegments: 9, depth, bevelSegments: 3, bevelThickness: bevel, bevelSize: bevel
    });
    geometry.translate(-center[0], -center[1], -depth / 2);
    geometry.rotateX(Math.PI);
    geometry.rotateY(slope);
    geometry.translate(0, 0, z);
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
  const plane = {depth:10, bevel:.95, center:[53,50], scale:.0102};
  return Buffer.concat([
    model([
      {...plane, shape:polygon([[2,47],[100,4],[99,7],[28,56],[3,50]])},
      {...plane, shape:polygon([[28,56],[99,6],[38,88],[35,85]]),z:-4},
      {...plane, shape:polygon([[37,64],[65,62],[37,88]]),z:-2},
      {...plane, shape:polygon([[37,64],[99,5],[102,6],[83,94],[80,96]]),slope:-.08,z:5}
    ]),
    model([{shape:note(),depth:14,bevel:1.25,scale:.0101,center:[47,50]}]),
    model([{shape:square(),depth:16,bevel:1.25,scale:.01015,center:[45,45]}]),
    model([{
      shape:polygon([[229,20],[229,116],[129,288],[329,288],[258,168],[236,206],[274,206],
        [189,279],[220,226],[181,226],[264.5,82],[411,335],[47,335]]),
      depth:43,bevel:2.45,scale:.0031,center:[229,194]
    }])
  ]);
};
