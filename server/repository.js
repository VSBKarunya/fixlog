import { MongoClient, ObjectId } from 'mongodb';

export async function connectTickets(uri, database) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const tickets = client.db(database).collection('tickets');
    await tickets.createIndex({ status: 1, updatedAt: -1 });
    return {
      async list() {
        const [active, resolved] = await Promise.all([
          tickets.find({ status: { $ne: 'Resolved' } }).sort({ updatedAt: -1 }).toArray(),
          tickets.find({ status: 'Resolved' }).sort({ updatedAt: -1 }).limit(200).toArray(),
        ]);
        const records = new Map([...active, ...resolved].map(record => [String(record._id), record]));
        return [...records.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
      async get(id) { return tickets.findOne({ _id: new ObjectId(id) }); },
      async create(ticket) {
        const result = await tickets.insertOne(ticket);
        return { ...ticket, _id: result.insertedId };
      },
      async update(id, version, change) {
        const { event, ...values } = change;
        return tickets.findOneAndUpdate({ _id: new ObjectId(id), version }, {
          $set: values, $inc: { version: 1 }, $push: { history: event },
        }, { returnDocument: 'after' });
      },
      ping: () => client.db(database).command({ ping: 1 }),
      close: () => client.close(),
    };
  } catch (error) { await client.close(); throw error; }
}
