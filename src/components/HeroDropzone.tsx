import React, { useState } from 'react';
import { Upload, ArrowRight, Image as ImageIcon } from 'lucide-react';
import { DEMO_PHOTOS } from '../data/studioPresets';
import { AiModelQuality } from '../types/studio';

interface HeroDropzoneProps {
  quality: AiModelQuality;
  onChangeQuality: (q: AiModelQuality) => void;
  onFilesSelected: (files: FileList | File[]) => void;
  onSelectDemo: (url: string, title: string) => void;
}

export const HeroDropzone: React.FC<HeroDropzoneProps> = ({
  quality,
  onChangeQuality,
  onFilesSelected,
  onSelectDemo,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-8">
      {/* 2-Column Balanced Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Column: Headline + Dropzone + Quality Switcher */}
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-slate-500">
              Studio Pemisahan Subjek AI · Pemrosesan Lokal di Browser
            </p>
            <h1
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Hapus Background Foto Presisi Studio, Resolusi Penuh Gratis.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Potong subjek secara otomatis dengan model neural AI tanpa kompresi resolusi, sempurnakan helai rambut atau detail tepi dengan kuas manual, lalu pasang latar pas foto maupun katalog produk dalam satu ruang kerja.
            </p>
          </div>

          {/* Interactive Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors bg-white ${
              isDragging
                ? 'border-sky-700 bg-sky-50/50'
                : 'border-slate-300 hover:border-slate-400'
            }`}
          >
            <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              <Upload className="w-5 h-5" />
            </div>

            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Seret & lepas satu atau beberapa foto di sini
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Mendukung PNG, JPG, WEBP hingga resolusi 4K · atau tempel langsung dari clipboard (Ctrl+V)
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer">
                <Upload className="w-4 h-4" />
                Pilih Berkas Foto
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onFilesSelected(e.target.files);
                    }
                  }}
                  className="hidden"
                />
              </label>

              <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                {(
                  [
                    { id: 'isnet_quint8', label: 'Kilat' },
                    { id: 'isnet_fp16', label: 'Seimbang' },
                    { id: 'isnet', label: 'Ultra HD' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeQuality(m.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      quality === m.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Demo Sample Selector */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Uji Langsung dengan Foto Studio
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik salah satu foto di bawah untuk menjalankan pemisahan latar AI secara langsung.
              </p>
            </div>
          </div>

          {/* Primary Featured Demo Frame */}
          <button
            type="button"
            onClick={() =>
              onSelectDemo(DEMO_PHOTOS[0].url, DEMO_PHOTOS[0].title)
            }
            className="group relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
          >
            <img
              src={DEMO_PHOTOS[0].url}
              alt={DEMO_PHOTOS[0].title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent flex items-end justify-between gap-4">
              <div className="text-white">
                <p className="text-sm font-semibold">{DEMO_PHOTOS[0].title}</p>
                <p className="text-xs text-slate-200">
                  {DEMO_PHOTOS[0].subtitle}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white rounded-lg whitespace-nowrap shrink-0">
                Hapus Latar
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>

          {/* Secondary 2 Demo Thumbnails */}
          <div className="grid grid-cols-2 gap-4">
            {DEMO_PHOTOS.slice(1).map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => onSelectDemo(demo.url, demo.title)}
                className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-200 flex items-center justify-center">
                  <img
                    src={demo.url}
                    alt={demo.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <ImageIcon className="w-6 h-6 text-slate-400 hidden" />
                </div>
                <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {demo.title}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {demo.subtitle}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-700 shrink-0" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Capability Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-mono text-slate-500">01. Ekspor HD Penuh</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">
            Tanpa Batas Resolusi & Watermark
          </p>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Unduh hasil potongan PNG transparan, WEBP, atau JPG hingga resolusi asli gambar tanpa perlu kredit berbayar.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-mono text-slate-500">02. Presisi Manual</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">
            Kuas Halus, Magic Wand & Anti-Halo
          </p>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Sempurnakan celah kecil dengan kuas hapus/pulihkan, klik area warna Magic Wand, serta slider penghalus tepi.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-mono text-slate-500">03. Studio Latar</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">
            Pas Foto Indonesia & Katalog Produk
          </p>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Tersedia warna merah/biru pas foto 3×4, latar gradien, blur DSLR, bayangan natural, dan outline stiker.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-mono text-slate-500">04. Privasi Lokal</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">
            Proses Langsung di Perangkat Anda
          </p>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Gambar diproses di browser menggunakan akselerasi WebAssembly/GPU tanpa mengunggah dokumen pribadi ke server lain.
          </p>
        </div>
      </div>
    </div>
  );
};
