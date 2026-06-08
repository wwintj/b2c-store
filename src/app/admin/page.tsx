import { AdminShell } from "@/components/admin-shell";
import os from "os";

export default function AdminHomePage() {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const memoryUsedPercent = Math.round(((totalMemory - freeMemory) / totalMemory) * 100);
  const loadAverage = os.loadavg()[0] ?? 0;
  const cpuCount = os.cpus().length;
  const cards = [
    { label: "CPU 使用率", value: `${Math.min(100, Math.round((loadAverage / Math.max(cpuCount, 1)) * 100))}%`, note: "按 1 分钟负载估算" },
    { label: "内存使用率", value: `${memoryUsedPercent}%`, note: `${Math.round((totalMemory - freeMemory) / 1024 / 1024)} MB 已用` },
    { label: "磁盘使用率", value: "示意", note: "后续可接入只读 df 数据" },
    { label: "入站流量", value: "示意", note: "当前未接入监控源" },
    { label: "出站流量", value: "示意", note: "当前未接入监控源" }
  ];

  return (
    <AdminShell title="仪表盘" description="后台运行状态概览。部分指标当前为示意数据。">
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((item) => (
          <div key={item.label} className="rounded-md border bg-card p-4">
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-3 text-2xl font-semibold">{item.value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{item.note}</p>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
