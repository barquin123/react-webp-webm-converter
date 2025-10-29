import React, { useState, useCallback } from 'react';
import JSZip from 'jszip';
import { useDropzone } from 'react-dropzone';

const Converter = () => {
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [convertedFiles, setConvertedFiles] = useState([]);
    const [status, setStatus] = useState("");
    const [isConverting, setIsConverting] = useState(false);
    const [isConversionComplete, setIsConversionComplete] = useState(false);
    const [quality, setQuality] = useState(0.85); // 💡 Add quality control
    const MAX_DIMENSION = 4096; // 💡 Limit image size for optimization

    const onDrop = useCallback((acceptedFiles) => {
        const filesWithProgress = acceptedFiles.map((file) => ({ file, progress: 0 }));
        setSelectedFiles((prev) => [...prev, ...filesWithProgress]);
        setConvertedFiles([]);
        setStatus(`Uploaded ${acceptedFiles.length} new file(s). Total: ${acceptedFiles.length + selectedFiles.length}`);
    }, [selectedFiles]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: 'image/png, image/jpeg',
    });

    const removeFile = (indexToRemove) => {
        setSelectedFiles((prev) => prev.filter((_, i) => i !== indexToRemove));
    };

    // ✅ Optimized image conversion
    const convertImageToWebP = (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement("canvas");
                    const ctx = canvas.getContext("2d");

                    // ✅ Resize if image is too large
                    let { width, height } = img;
                    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
                        const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
                        width *= scale;
                        height *= scale;
                    }

                    canvas.width = width;
                    canvas.height = height;

                    ctx.imageSmoothingEnabled = true; // keep smooth scaling
                    ctx.imageSmoothingQuality = "high";

                    ctx.drawImage(img, 0, 0, width, height);

                    // ✅ Convert to WebP with adjustable quality
                    canvas.toBlob(
                        (blob) => {
                            if (blob) {
                                const webpFile = new File(
                                    [blob],
                                    file.name.replace(/\.[^/.]+$/, ".webp"),
                                    { type: "image/webp" }
                                );
                                resolve(webpFile);
                            } else {
                                reject(new Error("Conversion failed"));
                            }
                        },
                        "image/webp",
                        quality // 💡 compression quality (0.85 default)
                    );
                };
                img.onerror = () => reject(new Error("Failed to load image"));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error("Failed to read file"));
            reader.readAsDataURL(file);
        });
    };

    const convertToWebP = async () => {
        if (!selectedFiles.length) {
            setStatus("Please select or drop images to convert!");
            return;
        }

        setConvertedFiles([]);
        setStatus("Converting images...");
        setIsConverting(true);
        setIsConversionComplete(false);

        const converted = [];
        for (let i = 0; i < selectedFiles.length; i++) {
            try {
                const file = selectedFiles[i].file;
                for (let progress = 0; progress <= 100; progress += 10) {
                    await new Promise((r) => setTimeout(r, 40));
                    setSelectedFiles((prev) =>
                        prev.map((f, idx) => (idx === i ? { ...f, progress } : f))
                    );
                }

                const webpFile = await convertImageToWebP(file);
                converted.push(webpFile);

                setSelectedFiles((prev) =>
                    prev.map((f, idx) =>
                        idx === i ? { ...f, progress: 100 } : f
                    )
                );
            } catch (error) {
                console.error("Error converting file:", error);
            }
        }

        setConvertedFiles(converted);
        setIsConverting(false);
        setIsConversionComplete(true);
        setStatus(
            converted.length > 1
                ? "Conversion successful! Download all files in a ZIP format."
                : "Conversion successful!"
        );
    };

    const downloadAllAsZip = async () => {
        const zip = new JSZip();
        const folder = zip.folder("Converted_WebP_Images");
        convertedFiles.forEach((file) => folder.file(file.name, file));

        setStatus("Creating ZIP...");
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(zipBlob);
        link.download = "Converted_Images.zip";
        link.click();
        URL.revokeObjectURL(link.href);
        setStatus("ZIP file ready for download!");
    };

    const downloadFile = (file) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(link.href);
    };

    const resetConverter = () => {
        setSelectedFiles([]);
        setConvertedFiles([]);
        setStatus("");
        setIsConverting(false);
        setIsConversionComplete(false);
    };

    return (
        <div className="converter">
            <h1>WebP Converter + Optimizer</h1>

            {/* 💡 Add Quality Control */}
            {!isConverting && !isConversionComplete && (
                <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                    <label htmlFor="quality" style={{ fontWeight: 'bold' }}>
                        Image Quality: {Math.round(quality * 100)}%
                    </label>
                    <input
                        type="range"
                        id="quality"
                        min="0.5"
                        max="1"
                        step="0.05"
                        value={quality}
                        onChange={(e) => setQuality(parseFloat(e.target.value))}
                        style={{ width: '200px', marginLeft: '10px' }}
                    />
                </div>
            )}

            {/* Dropzone */}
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

            {/* File list */}
            {selectedFiles.length > 0 && (
                <div className="file-list">
                    <h3>Uploaded Files:</h3>
                    <ul style={{ paddingLeft: 0 }}>
                        {selectedFiles.map((fileObj, index) => (
                            <li key={index} style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}>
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

            {/* Convert Button */}
            {!isConversionComplete && (
                <button
                    onClick={convertToWebP}
                    style={{
                        background: '#014599',
                        color: '#fff',
                        padding: '15px',
                        width: '200px',
                        fontSize: '16px',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'block',
                        margin: '20px auto',
                    }}
                >
                    CONVERT
                </button>
            )}

            <p style={{ fontWeight: 'bold' }}>{status}</p>

            {/* Download Buttons */}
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
