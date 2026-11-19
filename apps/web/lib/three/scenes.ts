import {
  AmbientLight,
  BoxGeometry,
  ConeGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
} from "three";

import type { SceneBuild } from "./runtime";
import type { SceneKey } from "./scene-meta";

/** A colour from the design tokens (styles/tokens.css stays the only place colours are written). */
export function tokenColour(token: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return value || "white";
}

export interface BuildContext {
  /** Fewer polygons and plain shading on weak devices. */
  lowPower: boolean;
}

const material = (colour: string, lowPower: boolean) =>
  lowPower
    ? new MeshLambertMaterial({ color: colour })
    : new MeshStandardMaterial({ color: colour, roughness: 0.45, metalness: 0.1 });

function lights(root: Group): void {
  root.add(new AmbientLight("white", 1.4));
  const sun = new DirectionalLight("white", 2.2);
  sun.position.set(3, 4, 5);
  root.add(sun);
}

/** A golden five-point star that turns slowly and bobs a little. */
function star({ lowPower }: BuildContext): SceneBuild {
  const root = new Group();
  lights(root);
  const outline = new Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? 1.7 : 0.75;
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  }
  outline.closePath();
  const geometry = new ExtrudeGeometry(outline, {
    depth: 0.5,
    bevelEnabled: !lowPower,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  geometry.center();
  const body = new Mesh(geometry, material(tokenColour("--color-rainbow-yellow"), lowPower));
  root.add(body);
  return {
    root,
    update(seconds) {
      body.rotation.y = seconds * 0.9;
      body.position.y = Math.sin(seconds * 1.6) * 0.12;
    },
  };
}

/** A sphere, a cube and a cone side by side, to turn around and look at. */
function shapes({ lowPower }: BuildContext): SceneBuild {
  const root = new Group();
  lights(root);
  const detail = lowPower ? 16 : 32;
  const items: [Mesh, number][] = [
    [
      new Mesh(
        new SphereGeometry(1, detail, detail),
        material(tokenColour("--color-rainbow-blue"), lowPower),
      ),
      -2.6,
    ],
    [
      new Mesh(
        new BoxGeometry(1.7, 1.7, 1.7),
        material(tokenColour("--color-rainbow-green"), lowPower),
      ),
      0,
    ],
    [
      new Mesh(
        new ConeGeometry(1, 2, detail),
        material(tokenColour("--color-rainbow-coral"), lowPower),
      ),
      2.6,
    ],
  ];
  for (const [mesh, x] of items) {
    mesh.position.x = x;
    root.add(mesh);
  }
  return {
    root,
    distance: 11,
    update(seconds) {
      items.forEach(([mesh], index) => {
        mesh.rotation.y = seconds * 0.5 + index;
      });
    },
  };
}

/** A soft burst of small stars drifting around a ring. */
function burst({ lowPower }: BuildContext): SceneBuild {
  const root = new Group();
  lights(root);
  const tokens = [
    "--color-rainbow-coral",
    "--color-rainbow-orange",
    "--color-rainbow-yellow",
    "--color-rainbow-green",
    "--color-rainbow-blue",
    "--color-rainbow-violet",
  ];
  const count = lowPower ? 10 : 18;
  const geometry = new IcosahedronGeometry(0.32, 0);
  const ring = new Group();
  const pieces: Mesh[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const piece = new Mesh(geometry, material(tokenColour(tokens[i % tokens.length]!), lowPower));
    piece.position.set(Math.cos(angle) * 2.4, Math.sin(angle * 2) * 0.9, Math.sin(angle) * 1.2);
    pieces.push(piece);
    ring.add(piece);
  }
  root.add(ring);
  return {
    root,
    distance: 10,
    update(seconds) {
      ring.rotation.y = seconds * 0.35;
      pieces.forEach((piece, index) => {
        const pulse = 1 + Math.sin(seconds * 2 + index) * 0.18;
        piece.scale.setScalar(pulse);
        piece.rotation.x = seconds + index;
      });
    },
  };
}

export const SCENE_BUILDERS: Record<SceneKey, (context: BuildContext) => SceneBuild> = {
  star,
  shapes,
  burst,
};
