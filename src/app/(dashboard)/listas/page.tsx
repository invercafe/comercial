import { prisma } from "@/lib/prisma";
import { LIST_CATEGORIES, sortListOptionValues } from "@/lib/list-categories";
import { ListCategoryManager } from "@/components/forms/list-category-manager";
import { ClientListManager } from "@/components/forms/client-list-manager";

export default async function ListasPage() {
  const [options, clients] = await Promise.all([
    prisma.listOption.findMany({
      where: { active: true },
    }),
    prisma.client.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { contracts: true } } },
    }),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Listas</h1>
        <p className="text-sm text-neutral-500">
          Opciones disponibles en el formulario de contratos. También se pueden agregar
          directamente desde ahí con &quot;+ nueva opción&quot;.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ClientListManager
          clients={clients.map((c) => ({
            id: c.id,
            name: c.name,
            contact: c.contact ?? "",
            contractCount: c._count.contracts,
          }))}
        />
        {LIST_CATEGORIES.map(({ category, label }) => {
          const categoryOptions = options.filter((o) => o.category === category);
          const sortedValues = sortListOptionValues(
            category,
            categoryOptions.map((o) => o.value)
          );
          return (
            <ListCategoryManager
              key={category}
              category={category}
              label={label}
              options={sortedValues.map((value) => {
                const match = categoryOptions.find((o) => o.value === value)!;
                return { id: match.id, value: match.value };
              })}
            />
          );
        })}
      </div>
    </div>
  );
}
