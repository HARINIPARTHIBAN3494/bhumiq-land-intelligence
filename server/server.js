
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors())
app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Land Intelligence AI backend is running',
    governmentDataIntegration: 'Pending authorization',
  })
})

app.get('/api/districts', (req, res) => {
  const districts = [
    'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore',
    'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode',
    'Kallakurichi', 'Kancheepuram', 'Kanniyakumari',
    'Karur', 'Krishnagiri', 'Madurai', 'Mayiladuthurai',
    'Nagapattinam', 'Namakkal', 'Nilgiris', 'Perambalur',
    'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem',
    'Sivaganga', 'Tenkasi', 'Thanjavur', 'Theni',
    'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli',
    'Tirupathur', 'Tiruppur', 'Tiruvallur',
    'Tiruvannamalai', 'Tiruvarur', 'Vellore',
    'Viluppuram', 'Virudhunagar',
  ]

  res.json({ success: true, count: districts.length, districts })
})

app.post('/api/land-records/search', (req, res) => {
  const { district, taluk, village, surveyNumber } = req.body

  if (!district || !taluk || !village || !surveyNumber) {
    return res.status(400).json({
      success: false,
      message: 'District, Taluk, Village and Survey Number are required.',
    })
  }

  res.status(202).json({
    success: true,
    message: 'Government data integration is pending authorization.',
    dataStatus: 'NOT_RETRIEVED',
    verified: false,
    record: {
      district,
      taluk,
      village,
      surveyNumber,
      recordedPattadhar: null,
      pattaNumber: null,
      landExtent: null,
      landClassification: null,
    },
  })
})

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`)
})
