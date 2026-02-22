import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './AdminView.css';

// API URL - this is where we get the registration data from
const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function AdminView() {
  // State to store all registrations
  const [registrations, setRegistrations] = useState([]);
  // State to show loading message
  const [loading, setLoading] = useState(true);
  // State to store error message
  const [error, setError] = useState(null);

  // This runs when the component first loads
  useEffect(function() {
    fetchRegistrations();
  }, []);

  // Function to get registrations from the backend
  async function fetchRegistrations() {
    try {
      setLoading(true);
      const response = await axios.get(API_URL + '/registrations');
      setRegistrations(response.data);
      setError(null);
    } catch (err) {
      // Handle errors
      let errorMessage = 'Failed to fetch registrations: ';
      if (err.response && err.response.data && err.response.data.error) {
        errorMessage = errorMessage + err.response.data.error;
      } else {
        errorMessage = errorMessage + err.message;
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  // Function to get CSS class name for status badge
  function getStatusBadgeClass(status) {
    if (status === 'validated') {
      return 'status-validated';
    } else if (status === 'failed') {
      return 'status-failed';
    } else if (status === 'pending') {
      return 'status-pending';
    } else {
      return '';
    }
  }

  // Function to count pending registrations
  function countPending() {
    let count = 0;
    for (let i = 0; i < registrations.length; i++) {
      if (registrations[i].validation_status === 'pending') {
        count = count + 1;
      }
    }
    return count;
  }

  // Function to count validated registrations
  function countValidated() {
    let count = 0;
    for (let i = 0; i < registrations.length; i++) {
      if (registrations[i].validation_status === 'validated') {
        count = count + 1;
      }
    }
    return count;
  }

  // Function to count failed registrations
  function countFailed() {
    let count = 0;
    for (let i = 0; i < registrations.length; i++) {
      if (registrations[i].validation_status === 'failed') {
        count = count + 1;
      }
    }
    return count;
  }

  // Show loading message while fetching data
  if (loading) {
    return <div className="admin-container">Loading registrations...</div>;
  }

  // Show error message if something went wrong
  if (error) {
    return (
      <div className="admin-container">
        <div className="error-message">{error}</div>
        <button onClick={fetchRegistrations} className="retry-button">Retry</button>
      </div>
    );
  }

  return (
    <div className="admin-container">
      <div className="admin-header">
        <h1>Driver Registrations</h1>
        <button onClick={fetchRegistrations} className="refresh-button">Refresh</button>
      </div>
      
      {registrations.length === 0 ? (
        <div className="no-registrations">No registrations found.</div>
      ) : (
        <div className="registrations-table-container">
          <table className="registrations-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>License Expiry</th>
                <th>Insurance Expiry</th>
                <th>Status</th>
                <th>Document Verification</th>
                <th>Documents</th>
                <th>Created At</th>
                <th>Validated At</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {registrations.map(function(reg) {
                // Extract filename from path
                const getFilename = (filePath) => {
                  if (!filePath) return null;
                  const parts = filePath.split(/[/\\]/);
                  return parts[parts.length - 1];
                };
                
                const licenseFilename = getFilename(reg.license_doc_path);
                const insuranceFilename = getFilename(reg.insurance_doc_path);
                
                // Determine file type from path
                const getFileType = (filePath) => {
                  if (!filePath) return null;
                  if (filePath.includes('licenses')) return 'licenses';
                  if (filePath.includes('insurance')) return 'insurance';
                  return null;
                };
                
                const licenseType = getFileType(reg.license_doc_path);
                const insuranceType = getFileType(reg.insurance_doc_path);
                
                // Build download URLs
                const baseUrl = API_URL.replace('/api', '') || 'http://localhost:5000';
                const licenseUrl = licenseFilename && licenseType 
                  ? `${baseUrl}/api/files/${licenseType}/${licenseFilename}` 
                  : null;
                const insuranceUrl = insuranceFilename && insuranceType 
                  ? `${baseUrl}/api/files/${insuranceType}/${insuranceFilename}` 
                  : null;
                
                return (
                  <React.Fragment key={reg.id}>
                  <tr>
                    <td>{reg.id}</td>
                    <td>{reg.first_name} {reg.last_name}</td>
                    <td>{reg.email}</td>
                    <td>{reg.phone}</td>
                    <td>{new Date(reg.license_expiry_date).toLocaleDateString()}</td>
                    <td>{new Date(reg.insurance_expiry_date).toLocaleDateString()}</td>
                    <td>
                      <span className={'status-badge ' + getStatusBadgeClass(reg.validation_status)}>
                        {reg.validation_status || 'pending'}
                      </span>
                    </td>
                    <td>
                      <div className="verification-status">
                        {reg.validation_status === 'pending' ? (
                          <span className="verification-pending">⏳ Pending</span>
                        ) : (
                          <>
                            <div className="doc-verification">
                              <strong>License:</strong>{' '}
                              {reg.license_is_fake === 1 ? (
                                <span className="fake-badge">❌ FAKE</span>
                              ) : reg.license_is_fake === 0 ? (
                                <span className="verified-badge">✓ Verified</span>
                              ) : (
                                <span className="unknown-badge">? Unknown</span>
                              )}
                              {reg.extracted_license_name && (
                                <div className="extracted-info">
                                  Name: {reg.extracted_license_name}
                                </div>
                              )}
                              {reg.extracted_license_dob && (
                                <div className="extracted-info">
                                  DOB: {new Date(reg.extracted_license_dob).toLocaleDateString()}
                                </div>
                              )}
                            </div>
                            <div className="doc-verification">
                              <strong>Insurance:</strong>{' '}
                              {reg.insurance_is_fake === 1 ? (
                                <span className="fake-badge">❌ FAKE</span>
                              ) : reg.insurance_is_fake === 0 ? (
                                <span className="verified-badge">✓ Verified</span>
                              ) : (
                                <span className="unknown-badge">? Unknown</span>
                              )}
                              {reg.extracted_insurance_vin && (
                                <div className="extracted-info">
                                  VIN: {reg.extracted_insurance_vin}
                                </div>
                              )}
                              {reg.extracted_insurance_mileage && (
                                <div className="extracted-info">
                                  Mileage: {reg.extracted_insurance_mileage.toLocaleString()} mi
                                </div>
                              )}
                            </div>
                            {reg.validation_confidence && (
                              <div className="confidence-score">
                                Confidence: {(reg.validation_confidence * 100).toFixed(1)}%
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="document-links">
                        {licenseUrl && (
                          <a 
                            href={licenseUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="document-link"
                            title="View License Document"
                          >
                            📄 License
                          </a>
                        )}
                        {insuranceUrl && (
                          <a 
                            href={insuranceUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="document-link"
                            title="View Insurance Document"
                          >
                            📄 Insurance
                          </a>
                        )}
                        {!licenseUrl && !insuranceUrl && <span className="no-docs">-</span>}
                      </div>
                    </td>
                    <td>{new Date(reg.created_at).toLocaleString()}</td>
                    <td>{reg.validated_at ? new Date(reg.validated_at).toLocaleString() : '-'}</td>
                    <td className="notes-cell" title={reg.validation_notes || ''}>
                      {reg.validation_notes || '-'}
                    </td>
                  </tr>
                  {/* Show detailed missing data row if validation failed */}
                  {reg.validation_status === 'failed' && (
                    <tr className="missing-data-row">
                      <td colSpan="12">
                        <div className="missing-data-details">
                          <h4>❌ Validation Failed - Why this document failed:</h4>
                          {reg.validation_notes && (
                            <div className="failure-reasons-block" title="Reasons from OpenAI and schema check">
                              <pre className="failure-reasons-text">{reg.validation_notes}</pre>
                            </div>
                          )}
                          <h4 className="missing-data-subtitle">Missing/Invalid fields (schema check):</h4>
                          <div className="missing-data-tables">
                            {/* License Missing Data */}
                            <div className="missing-data-section">
                              <h5>📄 License Document Issues:</h5>
                              <table className="missing-data-table">
                                <thead>
                                  <tr>
                                    <th>Field</th>
                                    <th>Expected</th>
                                    <th>Extracted</th>
                                    <th>Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className={reg.extracted_license_name ? 'valid-row' : 'invalid-row'}>
                                    <td>Full Name</td>
                                    <td>{reg.first_name} {reg.last_name}</td>
                                    <td>{reg.extracted_license_name || '❌ MISSING'}</td>
                                    <td>{reg.extracted_license_name_match === 'Exact' ? '✓ Match' : reg.extracted_license_name_match === 'Potential' ? '⚠ Partial' : '❌ No Match'}</td>
                                  </tr>
                                  <tr className={reg.extracted_license_dob ? 'valid-row' : 'invalid-row'}>
                                    <td>Date of Birth</td>
                                    <td>Required</td>
                                    <td>{reg.extracted_license_dob ? new Date(reg.extracted_license_dob).toLocaleDateString() : '❌ MISSING'}</td>
                                    <td>{reg.extracted_license_age_valid ? '✓ Age 18+' : '❌ Under 18'}</td>
                                  </tr>
                                  <tr className={reg.extracted_license_issue_date ? 'valid-row' : 'invalid-row'}>
                                    <td>Issue Date</td>
                                    <td>Required (>1 year ago)</td>
                                    <td>{reg.extracted_license_issue_date ? new Date(reg.extracted_license_issue_date).toLocaleDateString() : '❌ MISSING'}</td>
                                    <td>{reg.extracted_license_issue_valid ? '✓ Valid' : '❌ Too Recent'}</td>
                                  </tr>
                                  <tr className={reg.extracted_license_expiry_date ? 'valid-row' : 'invalid-row'}>
                                    <td>Expiration Date</td>
                                    <td>Required (not expired)</td>
                                    <td>{reg.extracted_license_expiry_date ? new Date(reg.extracted_license_expiry_date).toLocaleDateString() : '❌ MISSING'}</td>
                                    <td>{reg.extracted_license_not_expired ? '✓ Valid' : '❌ Expired'}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                            
                            {/* Insurance Missing Data */}
                            <div className="missing-data-section">
                              <h5>🚗 Insurance Document Issues:</h5>
                              <table className="missing-data-table">
                                <thead>
                                  <tr>
                                    <th>Field</th>
                                    <th>Expected</th>
                                    <th>Extracted</th>
                                    <th>Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className={reg.extracted_insurance_vin ? 'valid-row' : 'invalid-row'}>
                                    <td>VIN Number</td>
                                    <td>Required</td>
                                    <td>{reg.extracted_insurance_vin || '❌ MISSING'}</td>
                                    <td>{reg.extracted_insurance_vin ? '✓ Found' : '❌ Not Found'}</td>
                                  </tr>
                                  <tr className={reg.extracted_insurance_expiry_date ? 'valid-row' : 'invalid-row'}>
                                    <td>Expiration Date</td>
                                    <td>Required (not expired)</td>
                                    <td>{reg.extracted_insurance_expiry_date ? new Date(reg.extracted_insurance_expiry_date).toLocaleDateString() : '❌ MISSING'}</td>
                                    <td>{reg.extracted_insurance_expired ? '❌ Expired' : '✓ Valid'}</td>
                                  </tr>
                                  <tr className={reg.extracted_insurance_mileage !== null ? 'valid-row' : 'invalid-row'}>
                                    <td>Mileage</td>
                                    <td>{'< 200,000 miles'}</td>
                                    <td>{reg.extracted_insurance_mileage ? reg.extracted_insurance_mileage.toLocaleString() + ' mi' : '❌ MISSING'}</td>
                                    <td>{reg.extracted_insurance_mileage_valid ? '✓ Valid' : '❌ Too High'}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      
      <div className="stats">
        <div className="stat-item">
          <strong>Total:</strong> {registrations.length}
        </div>
        <div className="stat-item">
          <strong>Pending:</strong> {countPending()}
        </div>
        <div className="stat-item">
          <strong>Validated:</strong> {countValidated()}
        </div>
        <div className="stat-item">
          <strong>Failed:</strong> {countFailed()}
        </div>
      </div>
    </div>
  );
}

export default AdminView;
