import React, { useState, useCallback } from 'react';
import JSZip from 'jszip';
import { useDropzone } from 'react-dropzone';
import imageCompression from 'browser-image-compression'; // ✅ TinyPNG-like compression

const Converter = () => {
  const [selectedFiles, setSelectedFiles] = useState([]); // [{ file: File, progress: number }]
  const [convertedFiles, setConvertedFiles] = useState([]);
  const [status, setStatus] = useState('');
  const [isConverting, setIsConverting] = useState(false);
  const [isConversionComplete, setIsConversionComplete] = useState(false);

  const onDrop = useCallback((acceptedFiles) => {
    const filesWithProgress = acceptedFiles.map((file) => ({ file, progress: 0 }));
    setSelectedFiles((prevFiles) => [...prevFiles, ...filesWithProgress]);
    setConvertedFiles([]);
    setStatus(`Uploaded ${acceptedFiles.length} new file(s). Total: ${acceptedFiles.length + selectedFiles.length}`);
  }, [selectedFiles]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: 'image/png, image/jpeg',
  });

  const removeFile = (indexToRemove) => {
    setSelectedFiles((prevFiles) => prevFiles.filter((_, index) => index !== indexToRemove));
  };

  // ✅ Optimized conversion using TinyPNG-like compression
  const convertImageToWebP = async (file) => {
    const options = {
      maxSizeMB: 1, // Limit final size to ~1MB
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.8, // Similar to TinyPNG balance
    };

    const compressedFile = await imageCompression(file, options);
    return new File([compressedFile], file.name.replace(/\.[^/.]+$/, '.webp'), {
      type: 'image/webp',
    });
  };

  const convertToWebP = async () => {
    if (!selectedFiles.length) {
      setStatus('Please select or drop images to convert!');
      return;
    }

    setConvertedFiles([]);
    setStatus('Converting images...');
    setIsConverting(true);
    setIsConversionComplete(false);

    const converted = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      try {
        const file = selectedFiles[i].file;

        setSelectedFiles((prev) =>
          prev.map((f, index) => (index === i ? { ...f, progress: 0 } : f))
        );

        // Fake progress animation
        for (let progress = 0; progress < 100; progress += 10) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          setSelectedFiles((prev) =>
            prev.map((f, index) => (index === i ? { ...f, progress } : f))
          );
        }

        const webpFile = await convertImageToWebP(file);

        converted.push(webpFile);
        setSelectedFiles((prev) =>
          prev.map((f, index) => (index === i ? { ...f, progress: 100 } : f))
        );
      } catch (error) {
        console.error('Error converting file:', error);
      }
    }

    setConvertedFiles(converted);
    setIsConverting(false);
    setIsConversionComplete(true);

    setStatus(
      converted.length > 1
        ? 'Conversion successful! Download all files as ZIP.'
        : 'Conversion successful!'
    );
  };

  const downloadAllAsZip = async () => {
    const zip = new JSZip();
    const folder = zip.folder('Converted_WebP_Images');

    convertedFiles.forEach((file) => folder.file(file.name, file));

    setStatus('Creating ZIP...');
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(zipBlob);
    link.download = 'Converted_Images.zip';
    link.click();
    URL.revokeObjectURL(link.href);
    setStatus('ZIP file ready for download!');
  };

  const downloadFile = (file) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const resetConverter = () => {
    setSelectedFiles([]);
    setConvertedFiles([]);
    setStatus('');
    setIsConverting(false);
    setIsConversionComplete(false);
  };

  return (
    <div className="converter">
      <h1>WebP Converter (Optimized like TinyPNG)</h1>

      {!isConverting && !isConversionComplete && (
        <div
          {...getRootProps()}
          style={{
            border: '2px dashed #ccc',
            padding: '20px',
            textAlign: 'center',
            cursor: 'pointer',
            marginBottom: '20px',
          }}
        >
          <input {...getInputProps()} />
          {isDragActive ? (
            <p>Drop the files here...</p>
          ) : (
            <p>Drag & drop images here, or click to select</p>
          )}
        </div>
      )}

      {selectedFiles.length > 0 && (
        <div className="file-list">
          <h3>Uploaded Files:</h3>
          <ul style={{ paddingLeft: '0' }}>
            {selectedFiles.map((fileObj, index) => (
              <li
                key={index}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  marginBottom: '10px',
                }}
              >
                <span style={{ flex: 1 }}>{fileObj.file.name}</span>
                {isConverting && (
                  <div
                    style={{
                      position: 'relative',
                      width: '50%',
                      height: '5px',
                      background: '#e0e0e0',
                      borderRadius: '5px',
                      overflow: 'hidden',
                      margin: '0 10px',
                    }}
                  >
                    <div
                      style={{
                        width: `${fileObj.progress}%`,
                        height: '5px',
                        background: '#4caf50',
                        position: 'absolute',
                      }}
                    />
                  </div>
                )}
                {!isConverting && !isConversionComplete && (
                  <button
                    onClick={() => removeFile(index)}
                    style={{
                      marginLeft: '10px',
                      color: 'red',
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    ✖
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isConversionComplete && (
        <button
          onClick={convertToWebP}
          style={{
            marginTop: '10px',
            background: '#014599',
            border: 'none',
            color: '#fff',
            padding: '15px',
            display: 'block',
            margin: '0 auto',
            width: '200px',
            fontSize: '16px',
          }}
        >
          CONVERT
        </button>
      )}

      <p style={{ fontWeight: 'bold' }}>{status}</p>

      {convertedFiles.length > 1 && (
        <button
          onClick={downloadAllAsZip}
          style={{
            background: '#28a745',
            border: 'none',
            color: '#fff',
            padding: '10px 20px',
            fontSize: '16px',
            cursor: 'pointer',
            display: 'block',
            margin: '20px auto',
          }}
        >
          Download Files (ZIP)
        </button>
      )}

      {convertedFiles.length === 1 && (
        <div className="converted-files">
          <p>{convertedFiles[0].name}</p>
          <button
            onClick={() => downloadFile(convertedFiles[0])}
            style={{
              background: '#28a745',
              border: 'none',
              color: '#fff',
              padding: '10px 20px',
              fontSize: '16px',
              cursor: 'pointer',
              display: 'block',
              margin: '20px auto',
            }}
          >
            Download
          </button>
        </div>
      )}

      {isConversionComplete && (
        <button
          onClick={resetConverter}
          style={{
            marginTop: '20px',
            background: '#d50404',
            border: 'none',
            color: '#fff',
            padding: '10px 20px',
            fontSize: '16px',
            cursor: 'pointer',
            display: 'block',
            margin: '20px auto',
          }}
        >
          Convert Again?
        </button>
      )}
    </div>
  );
};

export default Converter;
