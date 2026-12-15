import { Button, Dropdown, Option, Text, tokens } from '@fluentui/react-components';
import { ArrowLeftRegular } from '@fluentui/react-icons';

// The 3D planner for one farm, inside the product chrome.
export function PlannerPage({ farm, farms, onBack, onOpen }) {
  return (
    <div style={{ height: '100vh', display: 'grid', gridTemplateRows: '48px 1fr', background: tokens.colorNeutralBackground1 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}` }}>
        <Button appearance="subtle" icon={<ArrowLeftRegular />} onClick={onBack}>All farms</Button>
        <Dropdown aria-label="Switch farm" value={farm.name} selectedOptions={[farm.id]} onOptionSelect={(_, d) => onOpen(d.optionValue)} style={{ minWidth: 260 }}>
          {farms.map((f) => <Option key={f.id} value={f.id}>{f.name}</Option>)}
        </Dropdown>
        <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{farm.town ? `${farm.town}, ` : ''}{farm.province}</Text>
      </header>
      <iframe title={`3D planner for ${farm.name}`} src={`./planner.html?farm=${encodeURIComponent(farm.id)}&embed=1`} style={{ border: 0, width: '100%', height: '100%' }} />
    </div>
  );
}
