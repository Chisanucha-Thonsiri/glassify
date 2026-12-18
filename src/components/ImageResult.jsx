import { useRef, useState, useEffect } from "react";
import * as ort from "onnxruntime-web";
import DetectionFrame from "./DetectionFrame.jsx";
import InfoOverlay from "./InfoOverlay.jsx";
import "../App.css";

function ImageResult({ imgSrc, session, drawModeFrame }) {
  const imageRef = useRef(null);
  const [detResult, setDetResult] = useState([]);

  const [activeOverlay, setActiveOverlay] = useState(null);

  const handleOpenOverlay = (classId) => {
    setActiveOverlay(classId);
  };

  const handleCloseOverlay = () => {
    setActiveOverlay(null);
  };

  const processImage = async () => {
    if (!imageRef.current || !session) return;

    const image = imageRef.current;
    if (!image.naturalWidth || !image.naturalHeight) return;
    const aiCanvas = document.createElement("canvas");
    aiCanvas.width = 640;
    aiCanvas.height = 640;
    const aiCtx = aiCanvas.getContext("2d");
    const targetSize = 640;
    const scale = Math.min(
      targetSize / image.naturalWidth,
      targetSize / image.naturalHeight,
    );
    const newW = image.naturalWidth * scale;
    const newH = image.naturalHeight * scale;
    const padX = (targetSize - newW) / 2;
    const padY = (targetSize - newH) / 2;
    aiCtx.fillStyle = "black";
    aiCtx.fillRect(0, 0, targetSize, targetSize);
    aiCtx.drawImage(image, padX, padY, newW, newH);

    const imagePixelData = aiCtx.getImageData(0, 0, 640, 640).data;
    const float32Data = new Float32Array(3 * 640 * 640);

    for (let i = 0; i < 640 * 640; i++) {
      float32Data[i] = imagePixelData[i * 4] / 255.0;
      float32Data[i + 640 * 640] = imagePixelData[i * 4 + 1] / 255.0;
      float32Data[i + 2 * 640 * 640] = imagePixelData[i * 4 + 2] / 255.0;
    }

    const tensor = new ort.Tensor("float32", float32Data, [1, 3, 640, 640]);

    try {
      const feeds = { images: tensor };
      const results = await session.run(feeds);
      const outputName = session.outputNames[0];
      const output = results[outputName].data;
      const dims = results[outputName].dims;
      const num_classes = dims[1] - 4;
      const num_boxes = dims[2];

      let rawDetections = [];

      for (let i = 0; i < num_boxes; i++) {
        let max_prob = 0;
        let class_id = -1;

        for (let c = 0; c < num_classes; c++) {
          let prob = output[(4 + c) * num_boxes + i];
          if (prob > max_prob) {
            max_prob = prob;
            class_id = c;
          }
        }

        if (max_prob > 0.563) {
          let cx = output[0 * num_boxes + i];
          let cy = output[1 * num_boxes + i];
          let w = output[2 * num_boxes + i];
          let h = output[3 * num_boxes + i];
          let x_minRaw = (cx - w / 2 - padX) / scale;
          let y_minRaw = (cy - h / 2 - padY) / scale;
          let box_wRaw = w / scale;
          let box_hRaw = h / scale;

          const rect = image.getBoundingClientRect();
          const displayRatioX = rect.width / image.naturalWidth;
          const displayRatioY = rect.height / image.naturalHeight;

          let x_min = x_minRaw * displayRatioX;
          let y_min = y_minRaw * displayRatioY;
          let box_w = box_wRaw * displayRatioX;
          let box_h = box_hRaw * displayRatioY;

          rawDetections.push({
            x_min: x_min,
            y_min: y_min,
            x_max: x_min + box_w,
            y_max: y_min + box_h,
            w: box_w,
            h: box_h,
            prob: max_prob,
            class_id: class_id,
          });
        }
      }
      const finalDetections = nms(rawDetections, 0.45);
      setDetResult(finalDetections);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    if (!imageRef.current || !imgSrc) return;
    const observer = new ResizeObserver(() => {
      processImage();
    });
    observer.observe(imageRef.current);
    return () => observer.disconnect();
  }, [imgSrc, session]);

  if (!imgSrc) {
    return null;
  } else {
    return (
      <>
        <div className="result-wrapper">
          <div className="result-container">
            <img
              ref={imageRef}
              src={imgSrc}
              alt="Uploaded"
              className="responsive-result-img"
              onLoad={processImage}
            />
            {detResult.map((det, index) => (
              <DetectionFrame
                key={index}
                det={det}
                drawModeFrame={drawModeFrame}
                onOpenOverlay={() => handleOpenOverlay(det.class_id)}
              />
            ))}
          </div>
          <div className="camera-hint">แตะที่กรอบหรือแว่นขยายเพื่อดูข้อมูลเครื่องแก้ว</div>
        </div>
        {activeOverlay !== null && (
          <InfoOverlay
            showOverlay={activeOverlay}
            setOverlay={handleCloseOverlay}
          />
        )}
      </>
    );
  }
}

function calIOU(box1, box2) {
  const xA = Math.max(box1.x_min, box2.x_min);
  const yA = Math.max(box1.y_min, box2.y_min);
  const xB = Math.min(box1.x_max, box2.x_max);
  const yB = Math.min(box1.y_max, box2.y_max);

  const intersect = Math.max(0, xB - xA) * Math.max(0, yB - yA);
  const areaBox1 = (box1.x_max - box1.x_min) * (box1.y_max - box1.y_min);
  const areaBox2 = (box2.x_max - box2.x_min) * (box2.y_max - box2.y_min);
  const union = areaBox1 + areaBox2 - intersect;
  const iou = intersect / union;
  return iou;
}

function nms(boxes, iouThreshold = 0.45) {
  boxes.sort((a, b) => b.prob - a.prob);
  const selectedBoxes = [];

  while (boxes.length > 0) {
    const currentBox = boxes.shift();
    selectedBoxes.push(currentBox);

    boxes = boxes.filter((box) => {
      if (box.class_id === currentBox.class_id) {
        const iou = calIOU(currentBox, box);
        return iou < iouThreshold;
      }
      return true;
    });
  }
  return selectedBoxes;
}

export default ImageResult;
