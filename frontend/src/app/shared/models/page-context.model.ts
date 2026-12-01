export interface DocTopic {
  id: string;
  title: string;
  content: string;
}

export interface PageContext {
  pageTitle: string;
  topics: DocTopic[];
}
