'use client';
import { useState } from 'react';
import s from './guide.module.css';
const source = 'https://www.flsenate.gov/Laws/Statutes/2026/1002.41';
export default function FloridaNotice() {
  const [open, setOpen] = useState(false),
    [parent, setParent] = useState(''),
    [district, setDistrict] = useState(''),
    [students, setStudents] = useState('');
  return (
    <>
      <section className={s.card + ' ' + s.screen}>
        <h2>Florida notice of intent</h2>
        <p>Prepare a letter for your county superintendent. The details you enter here stay in this tab.</p>
        {open ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              window.print();
            }}
          >
            <label>
              County school district
              <input
                required
                maxLength={150}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </label>
            <label>
              Parent or guardian’s full name
              <input required maxLength={150} value={parent} onChange={(e) => setParent(e.target.value)} />
            </label>
            <label>
              Children enrolling
              <textarea
                required
                maxLength={3500}
                rows={4}
                placeholder="For each child, enter the full legal name, home address and date of birth."
                value={students}
                onChange={(e) => setStudents(e.target.value)}
              />
            </label>
            <p>
              Check every child’s details, print and sign, then send it to your county superintendent. Keep
              a copy.
            </p>
            <button>Print or save notice as PDF</button>{' '}
            <button
              type="button"
              onClick={() => {
                setParent('');
                setDistrict('');
                setStudents('');
                setOpen(false);
              }}
            >
              Clear and close
            </button>
          </form>
        ) : (
          <button onClick={() => setOpen(true)}>Prepare notice</button>
        )}
      </section>
      {open && (
        <article className={s.print + ' ' + s.noticePrint}>
          <h1>Notice of intent to establish a home education program</h1>
          <p>To the Superintendent of {district}</p>
          <p>
            Under section 1002.41, Florida Statutes, I give notice of my intent to establish and maintain a
            home education program for the children listed below.
          </p>
          <h2>Enrolled children</h2>
          <p className={s.preserve}>{students}</p>
          <p>Parent or guardian: {parent}</p>
          <p className={s.signature}>Signature ____________________________ &nbsp; Date ______________</p>
          <small>Prepared using Florida Statutes § 1002.41(1)(a). {source}</small>
        </article>
      )}
    </>
  );
}
