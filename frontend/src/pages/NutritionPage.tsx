// frontend/src/pages/NutritionPage.tsx
import { GroceriesSection } from '@/components/domain/nutrition/GroceriesSection'
import { GtkSection } from '@/components/domain/nutrition/GtkSection'
import { MenuSection } from '@/components/domain/nutrition/MenuSection'
import { RecipesSection } from '@/components/domain/nutrition/RecipesSection'
import { WikiFoodSection } from '@/components/domain/nutrition/WikiFoodSection'
import { DomainTasksCard } from '@/components/domain/DomainTasksCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { useNutrition } from '@/hooks/useNutrition'

export function NutritionPage() {
  const { data, isError } = useNutrition()

  return (
    <div data-accent="NUTRITION" className="space-y-4">
      <PageHeader accent="NUTRITION" title="🥗 Nutrition" subtitle="Recettes, menu de la semaine, courses et aliments" />
      <DomainTasksCard domain="NUTRITION" />
      {isError && !data && <p className="text-sm text-red-600">Impossible de charger la page. Réessaie dans un instant.</p>}
      {!isError && !data && <div className="h-96 animate-pulse rounded-xl bg-gray-100" />}
      {data && (
        <Tabs
          label="Sections de la page Nutrition"
          tabs={[
            { id: 'recettes', label: 'Recettes', render: () => <RecipesSection data={data} /> },
            { id: 'menu', label: 'Menu', render: () => <MenuSection data={data} /> },
            { id: 'courses', label: 'Courses', render: () => <GroceriesSection data={data} /> },
            { id: 'wikifood', label: 'WikiFood', render: () => <WikiFoodSection data={data} /> },
            { id: 'gtk', label: 'GTK', render: () => <GtkSection data={data} /> },
          ]}
        />
      )}
    </div>
  )
}
