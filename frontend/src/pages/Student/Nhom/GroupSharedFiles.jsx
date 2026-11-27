import React from 'react';
import { Download } from 'lucide-react';

export default function GroupSharedFiles({ files, onDownload }) {
  return <div className="flex-1 p-6 overflow-y-auto bg-slate-50 text-left">
    <h4 className="font-bold text-sm text-[#0F2942] mb-4">Tệp tin & tài liệu của nhóm</h4>
    <div className="space-y-2">
      {files.length ? files.map((file) => <div key={file.id} className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-2">
        <div className="min-w-0"><p className="text-xs font-bold text-slate-800 truncate">{file.name}</p><p className="text-[10px] text-slate-400">{Math.ceil(file.size / 1024)} KB • {file.sender} • {new Date(file.createdAt).toLocaleDateString('vi-VN')}</p></div>
        <button type="button" onClick={() => onDownload(file)} aria-label={`Tải ${file.name}`} className="p-2 text-slate-500 hover:text-blue-600"><Download size={16} /></button>
      </div>) : <p className="text-xs text-slate-400 text-center py-6">Chưa có tài liệu trong nhóm.</p>}
    </div>
  </div>;
}
