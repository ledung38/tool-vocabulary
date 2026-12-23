import { siteConfig } from "@/config/site";

const Home = () => {
  return (
    <section className="flex flex-col items-center justify-center py-20 text-center">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {siteConfig.name}
      </h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        {siteConfig.description}
      </p>
    </section>
  );
};

export default Home;
