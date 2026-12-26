export function createRecorder(canvas, onChange) {
  let active = null;

  const save = (chunks, type) => {
    const url = URL.createObjectURL(new Blob(chunks, { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `xray-window.${type.includes('mp4') ? 'mp4' : 'webm'}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return function toggle() {
    if (active) {
      active.stop();
      active = null;
    } else {
      const chunks = [];
      const recorder = new MediaRecorder(canvas.captureStream(30));
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => save(chunks, recorder.mimeType);
      recorder.start();
      active = recorder;
    }
    onChange(Boolean(active));
  };
}
