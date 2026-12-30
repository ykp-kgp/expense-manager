import { useDb } from '@/lib/db-context';
import { Screen, Section, Row, type IconName } from '@/components/ui';

export default function Categories() {
  const { categories } = useDb();
  return (
    <Screen>
      <Section
        footer="Categories are predefined to keep things simple. Custom categories may come in a future update."
      >
        {categories.map((c) => (
          <Row
            key={c.id}
            title={c.name}
            icon={c.icon as IconName}
            iconColor={c.color}
          />
        ))}
      </Section>
    </Screen>
  );
}
