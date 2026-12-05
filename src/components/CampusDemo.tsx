import { useElementSize } from 'usehooks-ts';
import Campus3D from './Campus3D';

// 无 Convex / 无 API Key 时的规则模式入口：
// 3D 场景、地图、寻路与任务全部本地运行，0 Token 消耗。
export default function CampusDemo() {
  const [wrapperRef, { width, height }] = useElementSize();
  return (
    <div
      className="w-full lg:h-screen min-h-[560px] relative isolate overflow-hidden lg:p-8 shadow-2xl flex flex-col justify-start"
      ref={wrapperRef}
    >
      <Campus3D demo width={width} height={height} />
    </div>
  );
}
