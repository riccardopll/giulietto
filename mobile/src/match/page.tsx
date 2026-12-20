import {
  Canvas,
  Circle,
  DashPathEffect,
  Fill,
  Group,
  Image,
  Paint,
  Path,
  Shader,
  Skia,
  Text,
  TextPath,
  type SkImage,
  type SkTypeface,
} from "@shopify/react-native-skia";
import { createContext, memo, useContext, useEffect, useMemo, useState } from "react";
import { Image as Asset, StyleSheet } from "react-native";
import type { AvatarId } from "../../../src/shared/avatars";
import { avatarImages } from "../assets";
import { ink } from "../theme";
import { arch, circle, hatch, paperShader, path, roundel, wearShader } from "./art";
import type { Geometry, SeatSpot } from "./layout";

export type Faces = { roman: SkTypeface; italic: SkTypeface; slab: SkTypeface };
export const FacesContext = createContext<Faces | null>(null);
export const useFaces = () => useContext(FacesContext)!;
export const BLEED = 14;
const MOTTO = "GIULIETTO  ·  CHI SBAGLIA PAGA  ·  ";

function Portrait({
  spot,
  image,
  name,
  g,
  faces,
}: {
  spot: SeatSpot;
  image: SkImage | undefined;
  name: string;
  g: Geometry;
  faces: Faces;
}) {
  const { w, h } = g.frame;
  const art = useMemo(
    () => ({
      outer: path(arch(spot.x, spot.y, w, h)),
      rule: path(arch(spot.x, spot.y, w, h, 3.4)),
      window: path(arch(spot.x, spot.y, w, h, 5.2)),
      cast: path(arch(spot.x + 4, spot.y + 4.5, w, h, -0.5)),
      lines: hatch(spot.x - w / 2 - 4, spot.y - h / 2 - 4, w + 16, h + 16, 1.9),
      tone: hatch(spot.x - w / 2, spot.y - h / 2, w, h, 2.6, -1),
      key: path(circle(spot.x, spot.y - h / 2 - 1, 3.2)),
      plinth: path(
        `M${spot.x - w / 2 - 5} ${spot.y + h / 2 + 0.5}L${spot.x + w / 2 + 5} ${spot.y + h / 2 + 0.5}`,
      ),
    }),
    [spot, w, h],
  );
  const font = useMemo(() => Skia.Font(faces.italic, 16.5), [faces]);
  const width = font.measureText(name).width;
  return (
    <Group>
      <Group clip={art.cast}>
        <Group clip={art.outer} invertClip>
          <Path path={art.lines} style="stroke" strokeWidth={0.6} color={ink.black} />
        </Group>
      </Group>
      <Group clip={art.window}>
        <Path path={art.tone} style="stroke" strokeWidth={0.35} color={ink.sepia} opacity={0.35} />
        {image && (
          <Image
            image={image}
            x={spot.x - h / 2}
            y={spot.y - h / 2 + 1}
            width={h}
            height={h}
            fit="cover"
          />
        )}
      </Group>
      <Path path={art.outer} style="stroke" strokeWidth={2.1} color={ink.black} />
      <Path path={art.rule} style="stroke" strokeWidth={0.7} color={ink.black} />
      <Path path={art.plinth} style="stroke" strokeWidth={2.6} color={ink.black} strokeCap="butt" />
      <Path path={art.key} color={ink.black} />
      <Text
        text={name}
        font={font}
        x={spot.name.x - width / 2}
        y={spot.name.y + 5}
        color={ink.black}
      />
    </Group>
  );
}

function Roundel({ g, faces }: { g: Geometry; faces: Faces }) {
  const art = useMemo(() => roundel(g.cx, g.cy, g.radius), [g]);
  const { font, text } = useMemo(() => {
    const probe = Skia.Font(faces.roman, 10);
    const around = 2 * Math.PI * art.textRadius;
    const once = probe.measureText(MOTTO).width * 1.02;
    const repeats = Math.max(1, Math.round(around / (once * 1.2)));
    return {
      font: Skia.Font(faces.roman, (10 * around) / (once * repeats)),
      text: MOTTO.repeat(repeats),
    };
  }, [faces, art]);
  const black = ink.black;
  return (
    <Group>
      <Group clip={art.cast}>
        <Group clip={art.lip} invertClip>
          <Path path={art.hatch} style="stroke" strokeWidth={0.7} color={black} />
        </Group>
      </Group>
      <Group clip={art.field}>
        <Path path={art.rays} style="stroke" strokeWidth={0.45} color={black} opacity={0.8} />
      </Group>
      <Group clip={art.cardinal.outline} invertClip>
        <Group clip={art.ordinal.outline} invertClip>
          <Path path={art.minor.outline} style="stroke" strokeWidth={0.7} color={black} />
          <Group clip={art.minor.shade}>
            <Path path={art.dense} style="stroke" strokeWidth={0.55} color={black} />
          </Group>
        </Group>
        <Path path={art.ordinal.outline} style="stroke" strokeWidth={0.8} color={black} />
        <Group clip={art.ordinal.shade}>
          <Path path={art.dense} style="stroke" strokeWidth={0.6} color={black} />
        </Group>
      </Group>
      <Path path={art.cardinal.outline} style="stroke" strokeWidth={0.95} color={black} />
      <Group clip={art.cardinal.shade}>
        <Path path={art.dense} style="stroke" strokeWidth={0.75} color={black} />
      </Group>
      <Path path={art.bold} style="stroke" strokeWidth={2.2} color={black} />
      <Path path={art.medium} style="stroke" strokeWidth={1.2} color={black} />
      <Path path={art.fine} style="stroke" strokeWidth={0.65} color={black} />
      <Path path={art.ticks} style="stroke" strokeWidth={0.55} color={black} />
      <Path path={art.majors} style="stroke" strokeWidth={1.1} color={black} />
      <Path path={art.beads} color={black} />
      <TextPath path={art.text} text={text} font={font} color={black} />
      <Circle cx={g.cx} cy={g.cy} r={2.6} color={black} />
    </Group>
  );
}

type Portraits = { id: string; name: string; avatar: AvatarId }[];
const roster = (seats: Portraits) =>
  seats.map((seat) => `${seat.id}/${seat.name}/${seat.avatar}`).join();

export const Page = memo(
  function Page({ g, seats }: { g: Geometry; seats: Portraits }) {
    const faces = useFaces();
    const [images, setImages] = useState<Partial<Record<AvatarId, SkImage>>>({});
    const wanted = seats.map((seat) => seat.avatar).join();
    useEffect(() => {
      let live = true;
      const timers: ReturnType<typeof setTimeout>[] = [];
      const load = (avatar: AvatarId, tries: number) => {
        Skia.Data.fromURI(Asset.resolveAssetSource(avatarImages[avatar] as number)?.uri ?? "")
          .then((data) => {
            const image = Skia.Image.MakeImageFromEncoded(data);
            if (!image) throw new Error("portrait");
            if (live) setImages((before) => ({ ...before, [avatar]: image }));
          })
          .catch(() => {
            if (live && tries > 0) timers.push(setTimeout(() => load(avatar, tries - 1), 350));
          });
      };
      for (const avatar of wanted.split(",")) load(avatar as AvatarId, 8);
      return () => {
        live = false;
        timers.forEach(clearTimeout);
      };
    }, [wanted]);
    const width = g.width + BLEED * 2;
    const height = g.height + BLEED * 2;
    return (
      <Canvas style={[styles.page, { width, height }]}>
        <Fill>
          <Shader
            source={paperShader}
            uniforms={{ size: [width, height], fold: g.cy + BLEED + g.radius * 0.36 }}
          />
        </Fill>
        <Group transform={[{ translateX: BLEED }, { translateY: BLEED }]}>
          <Group layer={<Paint blendMode="multiply" opacity={0.9} />}>
            <Roundel g={g} faces={faces} />
            {seats.map((seat, index) =>
              g.seats[index].frame ? (
                <Portrait
                  key={seat.id}
                  spot={g.seats[index]}
                  image={images[seat.avatar]}
                  name={seat.name}
                  g={g}
                  faces={faces}
                />
              ) : null,
            )}
            {g.seats.map((spot, index) => (
              <Circle
                key={index}
                cx={spot.stamp.x}
                cy={spot.stamp.y}
                r={spot.stamp.size / 2 - 3}
                style="stroke"
                strokeWidth={0.9}
                color={ink.sepia}
                opacity={0.75}
              >
                <DashPathEffect intervals={[1.6, 3.2]} />
              </Circle>
            ))}
            <Fill blendMode="dstIn">
              <Shader source={wearShader} uniforms={{ strength: 0.42 }} />
            </Fill>
          </Group>
        </Group>
      </Canvas>
    );
  },
  (before, after) => before.g === after.g && roster(before.seats) === roster(after.seats),
);

const styles = StyleSheet.create({
  page: { position: "absolute", left: -BLEED, top: -BLEED },
});
