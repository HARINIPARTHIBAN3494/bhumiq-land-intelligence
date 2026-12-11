import TermsConditions from './TermsConditions'
import PrivacyPolicy from './PrivacyPolicy'
import { useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import jsPDF from 'jspdf'
import BulkSearch from './BulkSearch'
import './App.css'
import { getDistricts, searchLand } from './api'
import ContactUs from './ContactUs'
import AboutUs from './AboutUs'

type VillageRecord = {
  State: string
  District: string
  Mandal: string
  Village: string
}

type SearchRecord = {
  district: string
  taluk: string
  village: string
  surveyNumber: string
  subdivision: string
}

function App() {
  const isPrivacyPage = window.location.pathname === '/privacy'
  const isTermsPage = window.location.pathname === '/terms'
  const isContactPage = window.location.pathname === '/contact'
  const isAboutPage = window.location.pathname === '/about'

if (isAboutPage) return <AboutUs />

if (isContactPage) return <ContactUs />

if (isTermsPage) return <TermsConditions />
  if (isPrivacyPage) return <PrivacyPolicy />

  const [villages, setVillages] = useState<VillageRecord[]>([])
  const [loadingVillages, setLoadingVillages] = useState(true)

  const [activePage, setActivePage] = useState<'dashboard' | 'search' | 'bulk'>('dashboard')
  const [showResults, setShowResults] = useState(false)

  const [district, setDistrict] = useState('')
  const [taluk, setTaluk] = useState('')
  const [village, setVillage] = useState('')
  const [surveyNumber, setSurveyNumber] = useState('')
  const [subdivision, setSubdivision] = useState('')

  const [searchRecord, setSearchRecord] = useState<SearchRecord | null>(null)

  useEffect(() => {
    if (isPrivacyPage) {
      setLoadingVillages(false)
      return
    }

    fetch('/data/tamil_nadu_villages.csv')
      .then((response) => {
        if (!response.ok) throw new Error('Village dataset could not be loaded')
        return response.text()
      })
      .then((csvText) => {
        const parsed = Papa.parse<VillageRecord>(csvText, {
          header: true,
          skipEmptyLines: true,
        })

        setVillages(
          parsed.data.filter(
            (item) => item.District && item.Mandal && item.Village
          )
        )
      })
      .catch((error) => console.error('Village data error:', error))
      .finally(() => setLoadingVillages(false))
  }, [isPrivacyPage])

  useEffect(() => {
    if (isPrivacyPage) return

    getDistricts()
      .then((districtList) => {
        console.log('Backend connected! District count:', districtList.length)
      })
      .catch((error) => console.error('Backend connection error:', error))
  }, [isPrivacyPage])

  const districts = useMemo(
    () => [...new Set(villages.map((item) => item.District))].sort(),
    [villages]
  )

  const taluks = useMemo(
    () => [
      ...new Set(
        villages
          .filter((item) => item.District === district)
          .map((item) => item.Mandal)
      ),
    ].sort(),
    [villages, district]
  )

  const villageNames = useMemo(
    () => [
      ...new Set(
        villages
          .filter((item) => item.District === district && item.Mandal === taluk)
          .map((item) => item.Village)
      ),
    ].sort(),
    [villages, district, taluk]
  )

  const handleDistrictChange = (value: string) => {
    setDistrict(value)
    setTaluk('')
    setVillage('')
  }

  const handleTalukChange = (value: string) => {
    setTaluk(value)
    setVillage('')
  }

  const handleSearch = async () => {
    if (!district || !taluk || !village || !surveyNumber.trim()) {
      alert('Please fill District, Taluk, Village and Survey Number.')
      return
    }

    try {
      const result = await searchLand({
        district,
        taluk,
        village,
        surveyNumber: surveyNumber.trim(),
      })

      if (!result.success) {
        throw new Error(result.message || 'Land search failed')
      }

      setSearchRecord({
        district,
        taluk,
        village,
        surveyNumber: surveyNumber.trim(),
        subdivision: subdivision.trim(),
      })

      setShowResults(true)
      setActivePage('search')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      console.error('Land search error:', error)
      alert(
        error instanceof Error
          ? error.message
          : 'Unable to connect to backend.'
      )
    }
  }

  const resetSearch = () => {
    setDistrict('')
    setTaluk('')
    setVillage('')
    setSurveyNumber('')
    setSubdivision('')
    setSearchRecord(null)
    setShowResults(false)
    setActivePage('search')
  }

  const openPage = (page: 'dashboard' | 'search' | 'bulk') => {
    setActivePage(page)
    setShowResults(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const downloadPDF = () => {
    if (!searchRecord) return

    const pdf = new jsPDF()

    pdf.setFontSize(20)
    pdf.text('BHUMIQ', 20, 20)

    pdf.setFontSize(12)
    pdf.text('Land Intelligence Platform - Tamil Nadu Edition', 20, 30)
    pdf.line(20, 36, 190, 36)

    pdf.text(`District: ${searchRecord.district}`, 20, 50)
    pdf.text(`Taluk: ${searchRecord.taluk}`, 20, 60)
    pdf.text(`Village: ${searchRecord.village}`, 20, 70)
    pdf.text(`Survey Number: ${searchRecord.surveyNumber}`, 20, 80)
    pdf.text(
      `Subdivision: ${searchRecord.subdivision || 'Not provided'}`,
      20,
      90
    )

    pdf.setFontSize(13)
    pdf.text('Government Record Status', 20, 110)

    pdf.setFontSize(11)
    pdf.text('Patta / Chitta: Not connected', 20, 120)
    pdf.text('Recorded Pattadhar: Not retrieved', 20, 130)
    pdf.text('Land Extent: Not retrieved', 20, 140)
    pdf.text('Land Classification: Not retrieved', 20, 150)

    pdf.setFontSize(9)
    pdf.text(
      'This report contains search inputs only. It is not an official land record or ownership certificate.',
      20,
      170,
      { maxWidth: 170 }
    )

    pdf.save(`BHUMIQ-Report-${searchRecord.surveyNumber}.pdf`)
  }

  if (isPrivacyPage) {
    return <PrivacyPolicy />
  }

  return (
    <div className="bhum-home">
      {activePage === 'dashboard' ? (
        <>
          <header className="bh-topnav">
            <a
              className="bh-brand"
              href="#home"
              onClick={(e) => e.preventDefault()}
            >
              <span className="bh-brand-mark">B</span>
              <span>
                <strong>BHUMIQ</strong>
                <small>LAND INTELLIGENCE</small>
              </span>
            </a>

            <nav className="bh-nav-links">
              <a href="#home">Home</a>
              <a href="#features">Features</a>
              <a href="#coverage">Coverage</a>
              <a href="#about">About</a>
            </nav>

            <button
              className="bh-nav-button"
              onClick={() => openPage('search')}
            >
              Launch Platform ↗
            </button>
          </header>

          <main>
            <section className="bh-hero" id="home">
              <div className="bh-hero-content">
                <span className="bh-eyebrow">
                  <span className="bh-live-dot"></span>
                  TAMIL NADU LAND INTELLIGENCE PLATFORM
                </span>

                <h1>
                  Know the Land.
                  <br />
                  <span>Decide with Confidence.</span>
                </h1>

                <p>
                  A smarter workspace for land agents, builders, buyers and
                  investors. Organise land search references across Tamil Nadu
                  with one intelligent platform.
                </p>

                <div className="bh-hero-actions">
                  <button
                    className="bh-primary-btn"
                    onClick={() => openPage('search')}
                  >
                    Start Land Search <span>→</span>
                  </button>

                  <button
                    className="bh-outline-btn"
                    onClick={() => openPage('bulk')}
                  >
                    Explore Bulk Search
                  </button>
                </div>

                <div className="bh-hero-note">
                  <span>✦</span> Built for Tamil Nadu land workflows
                </div>
              </div>

              <div className="bh-hero-visual">
                <div className="bh-visual-glow"></div>

                <div className="bh-map-card">
                  <div className="bh-map-top">
                    <span>BHUMIQ / LAND OVERVIEW</span>
                    <span className="bh-map-status">● PLATFORM ACTIVE</span>
                  </div>

                  <div className="bh-map-art">
                    <div className="bh-map-grid"></div>
                    <div className="bh-map-plot plot-one"></div>
                    <div className="bh-map-plot plot-two"></div>
                    <div className="bh-map-plot plot-three"></div>
                    <div className="bh-map-plot plot-four"></div>
                    <div className="bh-map-pin">⌖</div>
                    <span className="bh-map-label">TAMIL NADU</span>
                  </div>

                  <div className="bh-map-bottom">
                    <div>
                      <small>LOCATION DATA</small>
                      <strong>District · Taluk · Village</strong>
                    </div>
                    <div>
                      <small>SEARCH MODE</small>
                      <strong>Single & Bulk</strong>
                    </div>
                  </div>
                </div>

                <div className="bh-floating-tag">✦ Land Intelligence</div>
              </div>
            </section>

            <section className="bh-trust-strip">
              <span>ONE PLATFORM</span>
              <i></i>
              <span>38 DISTRICTS</span>
              <i></i>
              <span>SINGLE SEARCH</span>
              <i></i>
              <span>BULK WORKFLOW</span>
            </section>

<section className="bh-dashboard-stats">
  <div className="bh-stats-heading">
    <span className="bh-eyebrow">BHUMIQ OVERVIEW</span>
    <h2>Platform at a Glance</h2>
    <p>Your Tamil Nadu land search workspace.</p>
  </div>

  <div className="bh-stats-grid">
    <div className="bh-stat-card">
      <span>District Coverage</span>
      <strong>38</strong>
      <small>Tamil Nadu districts</small>
    </div>

    <div className="bh-stat-card">
      <span>Village Entries</span>
      <strong>{villages.length.toLocaleString('en-IN')}</strong>
      <small>Dataset entries loaded</small>
    </div>

    <div className="bh-stat-card">
      <span>Bulk Capacity</span>
      <strong>500</strong>
      <small>Records per import</small>
    </div>

    <div className="bh-stat-card">
      <span>Government Data</span>
      <strong className="bh-stat-pending">Pending</strong>
      <small>Authorization required</small>
    </div>
  </div>
</section>


            <section className="bh-features" id="features">
              <div className="bh-section-heading">
                <span className="bh-eyebrow">WHAT BHUMIQ OFFERS</span>
                <h2>
                  Everything starts with <span>better land data.</span>
                </h2>
                <p>
                  Tools designed to organise and simplify land identification
                  workflows.
                </p>
              </div>

              <div className="bh-feature-grid">
                <article className="bh-feature-card">
                  <div className="bh-feature-icon">⌕</div>
                  <span className="bh-feature-number">01 / SEARCH</span>
                  <h3>Single Land Search</h3>
                  <p>
                    Enter district, taluk, village and survey number to create
                    a structured land search reference.
                  </p>
                  <button onClick={() => openPage('search')}>
                    Explore Search →
                  </button>
                </article>

                <article className="bh-feature-card bh-feature-highlight">
                  <div className="bh-feature-icon">▤</div>
                  <span className="bh-feature-number">02 / BULK</span>
                  <h3>Bulk Land Search</h3>
                  <p>
                    Import and organise multiple survey references using CSV
                    or Excel files.
                  </p>
                  <button onClick={() => openPage('bulk')}>
                    Explore Bulk Search →
                  </button>
                </article>

                <article className="bh-feature-card">
                  <div className="bh-feature-icon">⌖</div>
                  <span className="bh-feature-number">03 / LOCATION</span>
                  <h3>Location Intelligence</h3>
                  <p>
                    Navigate the available district, taluk and village dataset
                    in one organised workflow.
                  </p>
                  <button onClick={() => openPage('search')}>
                    Explore Locations →
                  </button>
                </article>
              </div>
            </section>

            <section className="bh-coverage" id="coverage">
              <div>
                <span className="bh-eyebrow">TAMIL NADU EDITION</span>
                <h2>
                  One state.
                  <br />
                  <span>38 districts.</span>
                </h2>
                <p>
                  Explore the location dataset available in the BHUMIQ platform.
                </p>
                <button
                  className="bh-outline-btn"
                  onClick={() => openPage('search')}
                >
                  Search a Location →
                </button>
              </div>

              <div className="bh-coverage-stats">
                <div>
                  <strong>38</strong>
                  <span>Districts in Tamil Nadu</span>
                </div>
                <div>
                  <strong>{villages.length.toLocaleString('en-IN')}</strong>
                  <span>Village entries loaded</span>
                </div>
                <div>
                  <strong>500</strong>
                  <span>Bulk records per import</span>
                </div>
              </div>
            </section>

            <section className="bh-about" id="about">
              <span className="bh-eyebrow">OUR PURPOSE</span>
              <h2>
                Make land information
                <br />
                <span>easier to navigate.</span>
              </h2>
              <p>
                BHUMIQ is an independent land intelligence platform in
                development. Government land-record integration is subject to
                official authorization and is not currently available.
              </p>
              <button
                className="bh-primary-btn"
                onClick={() => openPage('search')}
              >
                Get Started <span>→</span>
              </button>
            </section>
          </main>

          <footer className="bh-footer">
            <div className="bh-footer-brand">
              <strong>BHUMIQ</strong>
              <span>LAND INTELLIGENCE PLATFORM</span>
            </div>
            <p>Know the Land. Decide with Confidence.</p>
            <small>
              © 2026 BHUMIQ · Tamil Nadu Edition · Independent platform, not a
              government website.
            </small>
            <a href="/privacy">Privacy Policy</a>
            <a href="/terms">Terms & Conditions</a>
            <a href="/contact">Contact Us</a>
            <a href="/about">About BHUMIQ</a>
          </footer>
        </>
      ) : (
        <>
          <header className="bh-workspace-nav">
            <button
              className="bh-brand"
              onClick={() => openPage('dashboard')}
            >
              <span className="bh-brand-mark">B</span>
              <span>
                <strong>BHUMIQ</strong>
                <small>LAND INTELLIGENCE</small>
              </span>
            </button>

            <div className="bh-workspace-links">
              <button onClick={() => openPage('dashboard')}>← Home</button>
              <button onClick={() => openPage('search')}>Land Search</button>
              <button onClick={() => openPage('bulk')}>Bulk Search</button>
            </div>

            <span className="bh-workspace-edition">TAMIL NADU EDITION</span>
          </header>

          <div className="bh-workspace-content">
            {activePage === 'bulk' ? (
              <BulkSearch />
            ) : showResults && searchRecord ? (
              <section className="content-area">
                <div className="section-heading">
                  <div>
                    <h2>Land Search Results</h2>
                    <p>Survey reference and government record status</p>
                  </div>
                  <button className="secondary-button" onClick={resetSearch}>
                    ← New Search
                  </button>
                </div>

                <div className="result-card">
                  <div className="result-card-header">
                    <div>
                      <span className="eyebrow">SEARCH REFERENCE</span>
                      <h2>{searchRecord.surveyNumber}</h2>
                    </div>
                    <span className="pending-badge">DATA PENDING</span>
                  </div>

                  <div className="result-grid">
                    <div className="result-item">
                      <span>District</span>
                      <strong>{searchRecord.district}</strong>
                    </div>
                    <div className="result-item">
                      <span>Taluk / Mandal</span>
                      <strong>{searchRecord.taluk}</strong>
                    </div>
                    <div className="result-item">
                      <span>Village</span>
                      <strong>{searchRecord.village}</strong>
                    </div>
                    <div className="result-item">
                      <span>Subdivision</span>
                      <strong>
                        {searchRecord.subdivision || 'Not provided'}
                      </strong>
                    </div>
                  </div>

                  <div className="record-status-section">
                    <h3>Government Land Records</h3>
                    <p className="notice-text">
                      Official government land records are not yet connected.
                      The following information has not been retrieved.
                    </p>

                    <div className="record-status-grid">
                      {[
                        'Recorded Pattadhar',
                        'Patta / Chitta',
                        'Land Extent',
                        'Land Classification',
                      ].map((item) => (
                        <div className="record-status-item" key={item}>
                          <span>{item}</span>
                          <strong>Not retrieved</strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="result-actions">
                    <button className="primary-button" onClick={downloadPDF}>
                      ↓ Download PDF Report
                    </button>
                    <button className="secondary-button" onClick={resetSearch}>
                      Search Another Land
                    </button>
                  </div>

                  <p className="disclaimer">
                    This is not an official land ownership certificate.
                    Recorded Pattadhar details, when available from an
                    authorized source, must be independently verified.
                  </p>
                </div>
              </section>
            ) : (
              <section className="content-area">
                <div className="section-heading">
                  <div>
                    <span className="bh-eyebrow">BHUMIQ WORKSPACE</span>
                    <h2>Single Land Search</h2>
                    <p>
                      Enter the land survey details to create a search reference.
                    </p>
                  </div>
                </div>

                <div className="search-card">
                  <div className="card-title">
                    <div className="card-icon">⌕</div>
                    <div>
                      <h2>Land Identification</h2>
                      <p>Enter the location and survey details below.</p>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="form-group">
                      <label>District *</label>
                      <select
                        value={district}
                        onChange={(e) => handleDistrictChange(e.target.value)}
                      >
                        <option value="">Select District</option>
                        {districts.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Taluk / Mandal *</label>
                      <select
                        value={taluk}
                        onChange={(e) => handleTalukChange(e.target.value)}
                        disabled={!district}
                      >
                        <option value="">Select Taluk</option>
                        {taluks.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Village *</label>
                      <select
                        value={village}
                        onChange={(e) => setVillage(e.target.value)}
                        disabled={!taluk}
                      >
                        <option value="">Select Village</option>
                        {villageNames.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                      {loadingVillages && (
                        <small>Loading location data...</small>
                      )}
                    </div>

                    <div className="form-group">
                      <label>Survey Number *</label>
                      <input
                        type="text"
                        placeholder="Example: 123"
                        value={surveyNumber}
                        onChange={(e) => setSurveyNumber(e.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label>Subdivision Number</label>
                      <input
                        type="text"
                        placeholder="Example: 123/1A"
                        value={subdivision}
                        onChange={(e) => setSubdivision(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-note">
                    <span>ⓘ</span>
                    Government land records are not connected yet. This search
                    currently creates a location and survey reference only.
                  </div>

                  <div className="form-actions">
                    <button className="secondary-button" onClick={resetSearch}>
                      Clear Form
                    </button>
                    <button className="primary-button" onClick={handleSearch}>
                      Search Land →
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default App
