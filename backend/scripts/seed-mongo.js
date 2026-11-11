const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const uri = 'mongodb+srv://adityasuryawanshi470_db_user:ck8xwuibTxMPulgN@cluster0.3e5hg4b.mongodb.net/greenledger?retryWrites=true&w=majority';

const DATA_DIR = path.join(__dirname, '..', '.data');

function toObjectId(val) {
  if (!val) return val;
  if (typeof val === 'string' && val.length === 24 && /^[0-9a-fA-F]{24}$/.test(val)) {
    return new mongoose.Types.ObjectId(val);
  }
  return val;
}

async function migrate() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected to', mongoose.connection.name);

  const db = mongoose.connection.db;

  // 1. Companies
  const companiesRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'companies.json'), 'utf8'));
  const companiesCol = db.collection('companies');
  await companiesCol.deleteMany({});
  const companiesDocs = companiesRaw.map(c => ({
    ...c,
    _id: toObjectId(c._id),
    createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
    updatedAt: c.updatedAt ? new Date(c.updatedAt) : new Date(),
  }));
  if (companiesDocs.length > 0) {
    await companiesCol.insertMany(companiesDocs);
    console.log(`Inserted ${companiesDocs.length} companies`);
  }

  // 2. Uploads
  const uploadsRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'uploads.json'), 'utf8'));
  const uploadsCol = db.collection('uploads');
  await uploadsCol.deleteMany({});
  const uploadsDocs = uploadsRaw.map(u => ({
    ...u,
    _id: toObjectId(u._id),
    companyId: toObjectId(u.companyId),
    createdAt: u.createdAt ? new Date(u.createdAt) : new Date(),
    updatedAt: u.updatedAt ? new Date(u.updatedAt) : new Date(),
  }));
  if (uploadsDocs.length > 0) {
    await uploadsCol.insertMany(uploadsDocs);
    console.log(`Inserted ${uploadsDocs.length} uploads`);
  }

  // 3. Baselines
  const baselinesRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'baselines.json'), 'utf8'));
  const baselinesCol = db.collection('baselines');
  await baselinesCol.deleteMany({});
  const baselinesDocs = baselinesRaw.map(b => ({
    ...b,
    _id: toObjectId(b._id),
    companyId: toObjectId(b.companyId),
    evidenceTrail: (b.evidenceTrail || []).map(e => ({
      ...e,
      sourceUploadId: toObjectId(e.sourceUploadId),
    })),
    createdAt: b.createdAt ? new Date(b.createdAt) : new Date(),
    updatedAt: b.updatedAt ? new Date(b.updatedAt) : new Date(),
  }));
  if (baselinesDocs.length > 0) {
    await baselinesCol.insertMany(baselinesDocs);
    console.log(`Inserted ${baselinesDocs.length} baselines`);
  }

  // 4. Simulations
  const simulationsRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'simulations.json'), 'utf8'));
  const simulationsCol = db.collection('simulations');
  await simulationsCol.deleteMany({});
  const simulationsDocs = simulationsRaw.map(s => ({
    ...s,
    _id: toObjectId(s._id),
    companyId: toObjectId(s.companyId),
    baselineId: toObjectId(s.baselineId),
    createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
    updatedAt: s.updatedAt ? new Date(s.updatedAt) : new Date(),
  }));
  if (simulationsDocs.length > 0) {
    await simulationsCol.insertMany(simulationsDocs);
    console.log(`Inserted ${simulationsDocs.length} simulations`);
  }

  // 5. Reports
  const reportsRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'reports.json'), 'utf8'));
  const reportsCol = db.collection('reports');
  await reportsCol.deleteMany({});
  const reportsDocs = reportsRaw.map(r => ({
    ...r,
    _id: toObjectId(r._id),
    companyId: toObjectId(r.companyId),
    baselineId: toObjectId(r.baselineId),
    simulationId: toObjectId(r.simulationId),
    createdAt: r.createdAt ? new Date(r.createdAt) : new Date(),
    updatedAt: r.updatedAt ? new Date(r.updatedAt) : new Date(),
  }));
  if (reportsDocs.length > 0) {
    await reportsCol.insertMany(reportsDocs);
    console.log(`Inserted ${reportsDocs.length} reports`);
  }

  console.log('Migration completed successfully!');
  await mongoose.disconnect();
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
