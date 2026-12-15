import SlideFrame from "./SlideFrame";
import SlideImagePane from "./SlideImagePane";

export default function ImageTemplate({ slide, editable = false, onUpdate }) {
  return (
    <SlideFrame align="full" padding="none">
      <SlideImagePane
        src={slide.image}
        alt={slide.title || "Dia afbeelding"}
        fit={slide.imageFit || "contain"}
        bgColor={slide.imageBg || "#000000"}
        rotation={slide.imageRotation || 0}
        editable={editable}
        onUpdate={onUpdate}
      />
    </SlideFrame>
  );
}
