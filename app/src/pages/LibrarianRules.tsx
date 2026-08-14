import React from "react";
import { Download, Maximize2, FileText } from "lucide-react";

export default function LibrarianRules() {
  const pdfUrl = "../../Final_አቡቀለምሲስ_ቤተ_መጻሕፍት_መተዳደሪያ_ደንብ.pdf";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        {/* <div className="mb-5 flex items-center justify-between rounded-3xl bg-white/80 backdrop-blur shadow-xl border border-white/40 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-red-100">
              <FileText className="w-7 h-7 text-red-600" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-800">PDF Viewer</h1>
              <p className="text-sm text-slate-500">
                Smooth iframe based PDF rendering
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <a
              href={pdfUrl}
              download
              className="flex items-center gap-2 rounded-2xl bg-slate-900 text-white px-5 py-3 hover:scale-105 transition-all duration-200 shadow-lg"
            >
              <Download className="w-4 h-4" />
              Download
            </a>

            <button
              onClick={() => window.open(pdfUrl, "_blank")}
              className="flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-5 py-3 hover:bg-slate-100 transition-all duration-200 shadow-md"
            >
              <Maximize2 className="w-4 h-4" />
              Fullscreen
            </button>
          </div>
        </div> */}

        {/* PDF Container */}
        <div className="relative overflow-hidden rounded-[32px] shadow-2xl border border-white/40 bg-white">
          {/* Top Glow */}
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-blue-100/40 to-transparent pointer-events-none z-10" />

          <iframe
            src={pdfUrl}
            title="PDF Viewer"
            className="w-full h-[85vh] border-0"
          />

          {/* Bottom Overlay */}
          <div className="absolute bottom-0 inset-x-0 h-16 bg-gradient-to-t from-black/10 to-transparent pointer-events-none" />
        </div>
      </div>
    </div>
  );
}
